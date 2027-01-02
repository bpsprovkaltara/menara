/** Penyediaan otomatis akun PEGAWAI (#153): CRUD, impor Excel, dan backfill pada DB nyata. */
import { createHash, randomBytes } from "node:crypto";
import * as XLSX from "@e965/xlsx";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import { CreatePegawai, type CreatePegawaiInput } from "@/core/use-cases/pegawai/CreatePegawai";
import { applyPegawaiSync, previewPegawaiSync } from "@/core/use-cases/pegawai/SyncPegawaiFromExcel";
import { sediakanAkunPegawai } from "@/core/use-cases/pegawai/SediakanAkunPegawai";
import { kunciTulisPegawai } from "@/core/services/pegawai-change-log";
import { UpdatePegawai } from "@/core/use-cases/pegawai/UpdatePegawai";
import { PrismaClient, type AppRole, type Prisma, type StatusPegawai } from "@/generated/prisma/client";
import { BunPasswordHasher } from "@/infrastructure/auth/BunPasswordHasher";
import { PrismaPegawaiRepository } from "@/infrastructure/database/repositories/PrismaPegawaiRepository";
import { PrismaPegawaiSyncStore } from "@/infrastructure/database/repositories/PrismaPegawaiSyncStore";
import { PrismaRencanaPenugasanRepository } from "@/infrastructure/database/repositories/PrismaRencanaPenugasanRepository";
import { PrismaUserAccountRepository } from "@/infrastructure/database/repositories/PrismaUserAccountRepository";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { backfillAkunPegawai } from "../scripts/backfill-akun-pegawai";
import { describeRunIf } from "./helpers/bun-compat";
import { hapusDatabaseUjiLokal, safeTestDatabaseUrl, siapkanDatabaseUjiLokal } from "./helpers/menara-test-db";

const runId = randomBytes(8).toString("hex");
const UNIT = "unit153";
let urutan = 0;
const nipBaru = () => `2099010120990${String(++urutan).padStart(5, "0")}`;

describeRunIf(safeTestDatabaseUrl())("penyediaan otomatis akun PEGAWAI", () => {
  let db: PrismaClient;
  let repo: PrismaPegawaiRepository;
  const hasher = new BunPasswordHasher(4);

  beforeAll(async () => {
    // Backfill dan snapshot bersifat global: DB tersendiri mencegah gangguan suite lain.
    const url = await siapkanDatabaseUjiLokal("", runId);
    if (!url) throw new Error("DB uji tidak tersedia");
    db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
    repo = new PrismaPegawaiRepository(db, hasher);
    await db.unitKerja.create({ data: { id: UNIT, code: "6500", kodeBps: "6500", name: "Unit Sintetis" } });
  }, 120_000);

  beforeEach(async () => {
    await db.user.deleteMany();
    await db.pegawaiChangeLog.deleteMany();
    await db.auditLog.deleteMany();
    await db.pegawai.deleteMany();
  });

  afterAll(async () => {
    await db?.$disconnect();
    await hapusDatabaseUjiLokal("", runId);
  }, 120_000);

  function input(overrides: Partial<CreatePegawaiInput> = {}): CreatePegawaiInput {
    const nip = nipBaru();
    return {
      unitKerjaId: UNIT, nip, namaLengkap: `Pegawai ${nip.slice(-3)}`, email: `${nip}@uji.invalid`,
      jabatan: "Pelaksana", jenisJabatan: "PELAKSANA", golongan: "III/a", tanggalMasuk: new Date("2020-01-01"),
      ...overrides,
    };
  }
  /** Baris lama: pegawai yang ada sebelum fitur ini, jadi tanpa akun dan tanpa outbox. */
  function pegawaiLama(status: StatusPegawai, overrides: Partial<CreatePegawaiInput> = {}) {
    return db.pegawai.create({ data: { ...input(overrides), status } });
  }
  function akunLama(data: { email: string; pegawaiId?: string; isActive?: boolean; deletedAt?: Date; role?: AppRole }) {
    const { role = "PEGAWAI", ...user } = data;
    return db.user.create({
      data: { ...user, name: "Akun Lama", password: "hash-lama", activeRole: role, roles: { create: [{ role }] } },
    });
  }
  type BarisImpor = { nip: string; username?: string };
  type ModeImpor = "SAFE_MERGE" | "FULL_SNAPSHOT";
  const impor = async (baris: BarisImpor[], mode: ModeImpor = "SAFE_MERGE") => (await pratinjau(baris, mode))();
  /** Pratinjau sekarang; penerapannya dijalankan pemanggil. */
  async function pratinjau(baris: BarisImpor[], mode: ModeImpor = "SAFE_MERGE") {
    const sheet = XLSX.utils.json_to_sheet(baris.map(({ nip, username }) => ({
      NIP: nip, Nama: `Pegawai ${nip.slice(-3)}`, Jabatan: "Pelaksana", Wilayah: "Prov. Kalimantan Utara",
      "Gol.Akhir": "III/a", "TMT CPNS": "01-01-2020", Username: username ?? "",
    })));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Pegawai");
    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer;
    const fileSha256 = createHash("sha256").update(buffer).digest("hex");
    const store = new PrismaPegawaiSyncStore(db);
    const { preview } = await previewPegawaiSync(store, { buffer, fileName: "uji.xlsx", fileSha256, mode });
    return () => applyPegawaiSync(store, {
      buffer, fileSha256, mode, expectedPlanDigest: preview.planDigest,
      confirmFullSnapshot: true, actorId: "aktor-1", passwordHasher: hasher,
    });
  }
  /**
   * Jalankan `operasi` selagi transaksi lain sudah menulis tetapi belum commit;
   * commit baru terjadi sesudah `operasi` benar-benar menunggu lock.
   */
  async function selagiTransaksiLain<T>(
    tulis: (tx: Prisma.TransactionClient) => Promise<unknown>,
    operasi: () => Promise<T>,
    sesudahMenunggu?: (tx: Prisma.TransactionClient) => Promise<unknown>,
  ) {
    let hasil!: Promise<PromiseSettledResult<T>[]>;
    await db.$transaction(async (tx) => {
      await tulis(tx);
      hasil = Promise.allSettled([operasi()]);
      for (let i = 0; ; i++) {
        const [{ menunggu }] = await tx.$queryRaw<[{ menunggu: bigint }]>`
          SELECT count(*) AS menunggu FROM pg_stat_activity
          WHERE pg_backend_pid() = ANY(pg_blocking_pids(pid))`;
        if (Number(menunggu) > 0) return sesudahMenunggu?.(tx);
        if (i === 100) throw new Error("operasi tidak pernah menunggu lock");
        await Bun.sleep(50);
      }
    }, { timeout: 20_000 });
    return (await hasil)[0];
  }
  const akunMilik = (pegawaiId: string) => db.user.findMany({ where: { pegawaiId }, include: { roles: true } });

  it("pembuatan pegawai AKTIF/CUTI menghasilkan akun PEGAWAI, audit, dan satu outbox", async () => {
    for (const status of ["AKTIF", "CUTI"] as const) {
      const pegawai = unwrap(await new CreatePegawai(repo).execute(input({ status }), "aktor-1"));
      const [akun, ...lain] = await akunMilik(pegawai.id);
      expect(lain).toEqual([]);
      expect(akun).toMatchObject({
        email: pegawai.email, name: pegawai.namaLengkap, isActive: true, deletedAt: null,
        activeRole: "PEGAWAI", legacyRole: "EMPLOYEE",
      });
      expect(akun.roles.map((r) => r.role)).toEqual(["PEGAWAI"]);
      expect(akun.password).toMatch(/^\$2[aby]\$/);
      const audit = await db.auditLog.findMany({ where: { entityId: akun.id } });
      expect(audit).toHaveLength(1);
      expect(audit[0]).toMatchObject({ entity: "user_role", action: "CREATE", actorId: "aktor-1" });
      expect(JSON.stringify(audit)).not.toContain(akun.password);
      expect(await db.pegawaiChangeLog.count({ where: { pegawaiId: pegawai.id } })).toBe(1);
    }
  });

  it("pegawai PENSIUN, PINDAH, atau NON_AKTIF tidak dibuatkan akun", async () => {
    for (const status of ["PENSIUN", "PINDAH", "NON_AKTIF"] as const) {
      unwrap(await new CreatePegawai(repo).execute(input({ status })));
    }
    expect(await db.pegawai.count()).toBe(3);
    expect(await db.user.count()).toBe(0);
  });

  it("pengubahan status menjadi AKTIF/CUTI menyediakan akun bagi yang belum pernah punya", async () => {
    for (const status of ["AKTIF", "CUTI"] as const) {
      const lama = await pegawaiLama("NON_AKTIF");
      unwrap(await new UpdatePegawai(repo).execute(lama.id, { status }, "aktor-1"));
      expect(await akunMilik(lama.id)).toHaveLength(1);
    }
    const mati = await pegawaiLama("NON_AKTIF");
    const akunMati = await akunLama({ email: mati.email, pegawaiId: mati.id, isActive: false, role: "ADMIN" });
    const terhapus = await pegawaiLama("NON_AKTIF");
    const akunTerhapus = await akunLama({ email: terhapus.email, pegawaiId: terhapus.id, deletedAt: new Date() });
    for (const { id } of [mati, terhapus]) unwrap(await new UpdatePegawai(repo).execute(id, { status: "AKTIF" }));
    expect(await akunMilik(mati.id)).toMatchObject([{ id: akunMati.id, isActive: false, updatedAt: akunMati.updatedAt, roles: [{ role: "ADMIN" }] }]);
    expect(await akunMilik(terhapus.id)).toMatchObject([{ id: akunTerhapus.id, updatedAt: akunTerhapus.updatedAt }]);
  });

  it("bentrokan email tidak membatalkan pembuatan pegawai; kegagalan audit membatalkan semuanya", async () => {
    await akunLama({ email: "Dipakai@uji.invalid" });
    const pegawai = unwrap(await new CreatePegawai(repo).execute(input({ email: "dipakai@uji.invalid" })));
    expect(await akunMilik(pegawai.id)).toEqual([]);

    await db.$executeRawUnsafe("ALTER TABLE audit_log ADD CONSTRAINT uji153 CHECK (entity <> 'user_role') NOT VALID");
    try {
      const gagal = input();
      await expect(new CreatePegawai(repo).execute(gagal)).rejects.toThrow();
      expect(await db.pegawai.count({ where: { nip: gagal.nip } })).toBe(0);
      expect(await db.pegawaiChangeLog.count({ where: { nip: gagal.nip } })).toBe(0);
      expect(await db.user.count({ where: { email: gagal.email } })).toBe(0);
    } finally {
      await db.$executeRawUnsafe("ALTER TABLE audit_log DROP CONSTRAINT uji153");
    }
  });

  it("impor menyediakan akun bagi baris baru, CUTI lama, dan yang diaktifkan lagi; bukan PENSIUN", async () => {
    const cuti = await pegawaiLama("CUTI");
    const kembali = await pegawaiLama("NON_AKTIF");
    const pensiun = await pegawaiLama("PENSIUN");
    const pindah = await pegawaiLama("PINDAH");
    const baru = nipBaru();
    const baris = [cuti, kembali, pensiun, pindah, { nip: baru }].map(({ nip }) => ({ nip }));

    const hasil = await impor(baris);
    expect(hasil).toMatchObject({ created: 1, reactivated: 1, accountsCreated: 3, accountEmailConflicts: [], accountsNeedingReview: [] });
    const akun = await db.user.findMany({ include: { pegawai: true, roles: true }, orderBy: { pegawai: { nip: "asc" } } });
    expect(akun.map((a) => a.pegawai?.nip)).toEqual([cuti.nip, kembali.nip, baru]);
    for (const a of akun) expect(a).toMatchObject({ isActive: true, activeRole: "PEGAWAI", roles: [{ role: "PEGAWAI" }] });
    expect(await db.auditLog.count({ where: { entity: "user_role", action: "CREATE", actorId: "aktor-1" } })).toBe(3);
    expect(JSON.stringify([hasil, await db.auditLog.findMany()])).not.toContain(akun[0].password);

    // Impor ulang tanpa perubahan: akun, audit akun, dan outbox tidak bertambah.
    const logSebelum = await db.pegawaiChangeLog.count();
    expect(logSebelum).toBe(5);
    expect(await impor(baris)).toMatchObject({ unchanged: 5, accountsCreated: 0 });
    expect(await db.user.findMany({ include: { pegawai: true, roles: true }, orderBy: { pegawai: { nip: "asc" } } })).toEqual(akun);
    expect(await db.pegawaiChangeLog.count()).toBe(logSebelum);
  });

  it("impor ulang kedua mode tidak menimpa peran, tidak menghidupkan akun, dan melaporkannya", async () => {
    const lama = [];
    for (const role of ["KEPALA", "ADMIN", "SUPER_ADMIN"] as const) {
      const pegawai = await pegawaiLama("AKTIF");
      await akunLama({ email: pegawai.email, pegawaiId: pegawai.id, role });
      lama.push(pegawai);
    }
    const mati = await pegawaiLama("AKTIF");
    await akunLama({ email: mati.email, pegawaiId: mati.id, isActive: false, role: "ADMIN" });
    const terhapus = await pegawaiLama("CUTI");
    await akunLama({ email: terhapus.email, pegawaiId: terhapus.id, deletedAt: new Date() });
    const sebelum = await db.user.findMany({ include: { roles: true }, orderBy: { id: "asc" } });

    for (const mode of ["SAFE_MERGE", "FULL_SNAPSHOT"] as const) {
      const hasil = await impor([...lama, mati, terhapus].map(({ nip }) => ({ nip })), mode);
      expect(hasil.accountsCreated).toBe(0);
      expect(hasil.accountsNeedingReview).toHaveLength(2);
      expect(hasil.accountsNeedingReview[0]).toContain(mati.nip);
      expect(hasil.accountsNeedingReview[1]).toContain(terhapus.nip);
      expect(await db.user.findMany({ include: { roles: true }, orderBy: { id: "asc" } })).toEqual(sebelum);
    }
  });

  it("bentrokan email dilaporkan per pegawai tanpa membatalkan impor, juga antarbaris dan beda huruf", async () => {
    await akunLama({ email: "Dipakai@BPS.go.id" });
    const hurufBesar = await pegawaiLama("AKTIF", { email: "SAMA@bps.go.id" });
    const [bentrok, kembar, aman] = [nipBaru(), nipBaru(), nipBaru()];
    const hasil = await impor([
      { nip: bentrok, username: "dipakai" },
      { nip: kembar, username: "sama" },
      { nip: hurufBesar.nip },
      { nip: aman, username: "aman" },
    ]);
    expect(hasil).toMatchObject({ created: 3, accountsCreated: 2, accountsNeedingReview: [] });
    expect(hasil.accountEmailConflicts).toHaveLength(2);
    expect(hasil.accountEmailConflicts[0]).toContain(bentrok);
    expect(hasil.accountEmailConflicts[1]).toContain(kembar);
    expect(await db.pegawai.count({ where: { nip: { in: [bentrok, kembar, aman] } } })).toBe(3);
    expect((await db.user.findMany({ where: { pegawaiId: { not: null } }, orderBy: { email: "asc" } })).map((a) => a.email).sort()).toEqual(["SAMA@bps.go.id", "aman@bps.go.id"]);
  });

  it("impor 400 pegawai baru tetap di dalam batas waktu transaksi", async () => {
    const hasil = await impor(Array.from({ length: 400 }, () => ({ nip: nipBaru() })));
    expect([hasil.created, hasil.accountsCreated]).toEqual([400, 400]);
    expect(await db.userRole.count()).toBe(400);
    expect(await db.pegawaiChangeLog.count()).toBe(400);
  });

  it("impor menolak rencana usang bila pegawai dihapus atau akunnya dibuat saat impor menunggu", async () => {
    const dihapus = await pegawaiLama("AKTIF");
    const terapkan = await pratinjau([{ nip: dihapus.nip }]);
    expect(await selagiTransaksiLain(
      (tx) => tx.pegawai.update({ where: { id: dihapus.id }, data: { deletedAt: new Date() } }),
      terapkan,
      // Rencana disusun ulang dari keadaan terbaru, bukan gagal saat menulis.
    )).toMatchObject({ status: "rejected", reason: { name: "PegawaiSyncValidationError" } });
    expect(await akunMilik(dihapus.id)).toEqual([]);

    // Backfill memberi akun kepada pegawai yang akan dihapus oleh snapshot penuh.
    const keluar = await pegawaiLama("AKTIF");
    const snapshot = await pratinjau([{ nip: nipBaru() }], "FULL_SNAPSHOT");
    expect(await selagiTransaksiLain(async (tx) => {
      await kunciTulisPegawai(tx);
      await sediakanAkunPegawai(tx, { passwordHash: "hash-uji", actorId: null, source: "backfill" });
    }, snapshot)).toMatchObject({ status: "rejected", reason: { code: "CONFLICT" } });
    expect(await db.pegawai.findUnique({ where: { id: keluar.id } })).toMatchObject({ deletedAt: null });
    expect(await akunMilik(keluar.id)).toMatchObject([{ isActive: true }]);
  });

  it("backfill menunggu penghapusan pegawai yang sedang berjalan", async () => {
    const dihapus = await pegawaiLama("AKTIF");
    expect(await selagiTransaksiLain(
      (tx) => tx.pegawai.update({ where: { id: dihapus.id }, data: { deletedAt: new Date() } }),
      () => backfillAkunPegawai(db, hasher),
    )).toMatchObject({ status: "fulfilled", value: { dibuat: [] } });
    expect(await akunMilik(dihapus.id)).toEqual([]);
  });

  it("akun yang dibuat admin di sela proses tidak dilaporkan sebagai bentrokan email", async () => {
    for (const [isActive, jumlahDitinjau] of [[true, 0], [false, 1]] as const) {
      const pegawai = await pegawaiLama("AKTIF");
      expect(await selagiTransaksiLain(
        (tx) => tx.user.create({ data: { email: pegawai.email, name: "Akun Admin", password: "hash", pegawaiId: pegawai.id, isActive } }),
        () => backfillAkunPegawai(db, hasher),
      )).toMatchObject({ status: "fulfilled", value: { dibuat: [], bentrokEmail: [], perluDitinjau: { length: jumlahDitinjau } } });
      expect(await akunMilik(pegawai.id)).toHaveLength(1);
    }
    const bentrok = await pegawaiLama("AKTIF");
    expect(await selagiTransaksiLain(
      (tx) => tx.user.create({ data: { email: bentrok.email, name: "Akun Lain", password: "hash" } }),
      () => backfillAkunPegawai(db, hasher),
    )).toMatchObject({ status: "fulfilled", value: { dibuat: [], bentrokEmail: [{ id: bentrok.id }] } });
  });

  it("impor yang berbalapan dengan pembuatan akun admin gagal sebagai konflik, bukan galat server", async () => {
    const pegawai = await pegawaiLama("AKTIF");
    expect(await selagiTransaksiLain(
      (tx) => tx.user.create({ data: { email: pegawai.email, name: "Akun Admin", password: "hash", pegawaiId: pegawai.id } }),
      await pratinjau([{ nip: pegawai.nip }]),
    )).toMatchObject({ status: "rejected", reason: { code: "CONFLICT" } });
    expect(await akunMilik(pegawai.id)).toHaveLength(1);
  });

  it("akun manual menunggu impor dan ditolak bila pegawainya sudah dihapus", async () => {
    const pegawai = await pegawaiLama("AKTIF");
    const akun = new PrismaUserAccountRepository(db);
    expect(await selagiTransaksiLain(
      async (tx) => {
        await kunciTulisPegawai(tx);
        await tx.pegawai.update({ where: { id: pegawai.id }, data: { deletedAt: new Date() } });
      },
      () => akun.createUserAccount({
        email: pegawai.email, name: "Akun Admin", passwordHash: "hash", pegawaiId: pegawai.id,
        roles: ["PEGAWAI"], activeRole: "PEGAWAI", actorId: "aktor-1",
      }),
    )).toMatchObject({ status: "rejected", reason: { code: "CONFLICT" } });
    expect(await akunMilik(pegawai.id)).toEqual([]);
  });

  it("realisasi penugasan tidak deadlock dengan impor yang sedang mengubah pegawai yang sama", async () => {
    const pegawai = await pegawaiLama("AKTIF");
    const tujuan = await db.unitKerja.create({ data: { code: "6599", name: "Satker Tujuan" } });
    const jabatan = await db.jabatan.create({ data: { nama: "Jabatan Uji", rumpun: "Jabatan Uji", jenisJabatan: "FUNGSIONAL" } });
    const formasi = await db.formasiJabatan.create({ data: { satkerId: tujuan.id, jabatanId: jabatan.id } });
    const rencana = await db.rencanaPenugasan.create({
      data: { tahun: 2026, jenis: "PROMOSI", pegawaiId: pegawai.id, formasiJabatanId: formasi.id, jumlah: 1 },
    });
    try {
      expect(await selagiTransaksiLain(
        (tx) => kunciTulisPegawai(tx),
        () => new PrismaRencanaPenugasanRepository(db).realisasi({
          id: rencana.id, pegawaiId: pegawai.id, formasiJabatanId: formasi.id, satkerFormasi: tujuan.id,
          tanggalEfektif: new Date("2026-01-01"), realisasiPada: new Date("2026-01-02"),
        }),
        async (tx) => {
          await tx.pegawai.update({ where: { id: pegawai.id }, data: { namaLengkap: "Nama Impor" } });
          await Bun.sleep(5_500); // melewati batas waktu transaksi bawaan Prisma
        },
      )).toMatchObject({ status: "fulfilled" });
      expect(await db.pegawai.findUnique({ where: { id: pegawai.id } })).toMatchObject({ namaLengkap: "Nama Impor", unitKerjaId: tujuan.id });
    } finally {
      await db.rencanaPenugasan.deleteMany();
      await db.penugasanJabatan.deleteMany();
      await db.formasiJabatan.deleteMany();
    }
  }, 15_000);

  it.each([
    ["dihapus", { status: "NON_AKTIF", deletedAt: new Date("2026-01-01") }],
    ["dinonaktifkan", { status: "PENSIUN" }],
  ] as const)("realisasi penugasan ditolak bila pegawainya %s selagi menunggu impor", async (_, perubahan) => {
    const pegawai = await pegawaiLama("AKTIF");
    const tujuan = await db.unitKerja.create({ data: { code: "6598", name: "Satker Tujuan" } });
    const jabatan = await db.jabatan.create({ data: { nama: "Jabatan Uji 162", rumpun: "Jabatan Uji", jenisJabatan: "FUNGSIONAL" } });
    const formasi = await db.formasiJabatan.create({ data: { satkerId: tujuan.id, jabatanId: jabatan.id } });
    const rencana = await db.rencanaPenugasan.create({
      data: { tahun: 2026, jenis: "PROMOSI", pegawaiId: pegawai.id, formasiJabatanId: formasi.id, jumlah: 1 },
    });
    try {
      expect(await selagiTransaksiLain(
        (tx) => kunciTulisPegawai(tx),
        () => new PrismaRencanaPenugasanRepository(db).realisasi({
          id: rencana.id, pegawaiId: pegawai.id, formasiJabatanId: formasi.id, satkerFormasi: tujuan.id,
          tanggalEfektif: new Date("2026-01-01"), realisasiPada: new Date("2026-01-02"),
        }),
        (tx) => tx.pegawai.update({ where: { id: pegawai.id }, data: perubahan }),
      )).toMatchObject({ status: "rejected", reason: { code: "CONFLICT" } });
      expect(await db.penugasanJabatan.count()).toBe(0);
      expect(await db.pegawaiChangeLog.count()).toBe(0);
      expect(await db.rencanaPenugasan.findUnique({ where: { id: rencana.id } })).toMatchObject({ realisasiPada: null });
    } finally {
      await db.rencanaPenugasan.deleteMany();
      await db.penugasanJabatan.deleteMany();
      await db.formasiJabatan.deleteMany();
      await db.jabatan.delete({ where: { id: jabatan.id } });
      await db.pegawai.deleteMany();
      await db.unitKerja.delete({ where: { id: tujuan.id } });
    }
  });

  it("konflik dari SQL mentah maupun saat COMMIT menjadi konflik, galat lain tetap apa adanya", async () => {
    const jalankan = (kerja: (tx: Prisma.TransactionClient) => Promise<unknown>) =>
      new PrismaPegawaiSyncStore(db).runInSerializableTransaction((tx) => kerja(tx as unknown as Prisma.TransactionClient));
    const lempar = (kode: string) => (tx: Prisma.TransactionClient) =>
      tx.$executeRawUnsafe(`DO $$ BEGIN RAISE EXCEPTION 'uji' USING ERRCODE = '${kode}'; END $$`);
    for (const kode of ["40001", "40P01"]) {
      await expect(jalankan(lempar(kode))).rejects.toMatchObject({ code: "CONFLICT" });
    }
    await expect(jalankan(lempar("22000"))).rejects.not.toMatchObject({ code: "CONFLICT" });

    await db.$executeRawUnsafe("CREATE FUNCTION uji153_commit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'uji' USING ERRCODE = '40001'; END $$");
    await db.$executeRawUnsafe("CREATE CONSTRAINT TRIGGER uji153_commit AFTER INSERT ON users DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION uji153_commit()");
    try {
      let sampaiAkhir = false;
      await expect(jalankan(async (tx) => {
        await tx.user.create({ data: { email: "commit@uji.invalid", name: "Uji", password: "hash" } });
        sampaiAkhir = true;
      })).rejects.toMatchObject({ code: "CONFLICT" });
      expect(sampaiAkhir).toBe(true);
    } finally {
      await db.$executeRawUnsafe("DROP TRIGGER uji153_commit ON users");
      await db.$executeRawUnsafe("DROP FUNCTION uji153_commit()");
    }
  });

  it("akun manual menunggu impor yang lama, lalu ditolak sebagai konflik bila akunnya sudah dibuat", async () => {
    const [menunggu, didahului] = [await pegawaiLama("AKTIF"), await pegawaiLama("AKTIF")];
    const buat = ({ id, email }: { id: string; email: string }) => new PrismaUserAccountRepository(db).createUserAccount({
      email, name: "Akun Admin", passwordHash: "hash", pegawaiId: id,
      roles: ["PEGAWAI"], activeRole: "PEGAWAI", actorId: "aktor-1",
    });
    expect(await selagiTransaksiLain(
      async (tx) => {
        await kunciTulisPegawai(tx);
        await sediakanAkunPegawai(tx, { nips: [didahului.nip], passwordHash: "hash", actorId: null, source: "excel-sync" });
      },
      () => Promise.allSettled([buat(menunggu), buat(didahului)]),
      // Lebih lama dari batas waktu transaksi bawaan Prisma (5 detik).
      () => Bun.sleep(5_500),
    )).toMatchObject({ value: [{ status: "fulfilled" }, { status: "rejected", reason: { code: "CONFLICT" } }] });
    expect(await akunMilik(menunggu.id)).toHaveLength(1);
    expect(await akunMilik(didahului.id)).toHaveLength(1);
  }, 15_000);

  it("spasi di tepi email pegawai tidak terbawa ke akun", async () => {
    const pegawai = await pegawaiLama("AKTIF", { email: " spasi@uji.invalid " });
    await backfillAkunPegawai(db, hasher);
    expect(await akunMilik(pegawai.id)).toMatchObject([{ email: "spasi@uji.invalid" }]);
  });

  it("backfill membuat akun yang kurang, melaporkan sisanya, dan aman diulang serta paralel", async () => {
    const aktif = await pegawaiLama("AKTIF");
    const cuti = await pegawaiLama("CUTI");
    for (const status of ["PENSIUN", "PINDAH", "NON_AKTIF"] as const) await pegawaiLama(status);
    const admin = await pegawaiLama("AKTIF");
    await akunLama({ email: admin.email, pegawaiId: admin.id, role: "SUPER_ADMIN" });
    const mati = await pegawaiLama("AKTIF");
    await akunLama({ email: mati.email, pegawaiId: mati.id, isActive: false });
    const terhapus = await pegawaiLama("CUTI");
    await akunLama({ email: terhapus.email, pegawaiId: terhapus.id, deletedAt: new Date() });
    const bentrok = await pegawaiLama("AKTIF");
    await akunLama({ email: bentrok.email.toUpperCase() });
    // Dihapus snapshot penuh lalu didaftarkan lagi: baris pegawai baru, akun lama nonaktif.
    const keluar = await pegawaiLama("NON_AKTIF");
    await db.pegawai.update({ where: { id: keluar.id }, data: { deletedAt: new Date() } });
    await akunLama({ email: "lama@uji.invalid", pegawaiId: keluar.id, isActive: false });
    const kembali = await pegawaiLama("AKTIF", { nip: keluar.nip, email: "baru@uji.invalid" });
    const akunSebelum = await db.user.findMany({ include: { roles: true }, orderBy: { id: "asc" } });

    const serentak = await Promise.all([backfillAkunPegawai(db, hasher), backfillAkunPegawai(db, hasher)]);
    expect(serentak.flatMap((h) => h.dibuat.map((p) => p.id)).sort()).toEqual([aktif.id, cuti.id].sort());
    const ulang = await backfillAkunPegawai(db, hasher);
    expect(ulang.dibuat).toEqual([]);
    expect(ulang.bentrokEmail.map((p) => p.id)).toEqual([bentrok.id]);
    expect(ulang.perluDitinjau.map((p) => p.id).sort()).toEqual([mati.id, terhapus.id, kembali.id].sort());

    for (const { id } of [aktif, cuti]) {
      expect(await akunMilik(id)).toMatchObject([{ isActive: true, activeRole: "PEGAWAI", roles: [{ role: "PEGAWAI" }] }]);
    }
    expect(await db.user.findMany({ where: { id: { in: akunSebelum.map((a) => a.id) } }, include: { roles: true }, orderBy: { id: "asc" } })).toEqual(akunSebelum);
    expect(await db.auditLog.count({ where: { entity: "user_role", action: "CREATE", actorId: null } })).toBe(2);
    expect(await db.pegawaiChangeLog.count()).toBe(0);
  });
});
