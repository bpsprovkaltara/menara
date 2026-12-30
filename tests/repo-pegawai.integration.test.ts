import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import { type PrismaClient } from "@/generated/prisma/client";
import { ConflictError, ValidationError } from "@/core/errors/domain-error";
import type { CreatePegawaiDTO } from "@/core/repositories/IPegawaiRepository";
import { BunPasswordHasher } from "@/infrastructure/auth/BunPasswordHasher";
import { PrismaPegawaiRepository } from "@/infrastructure/database/repositories/PrismaPegawaiRepository";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

/** Akhiran digit unik untuk NIP 18 digit palsu, email, dan nama sintetis. */
function akhiranUnik(): string {
  return randomUUID().replace(/\D/g, "").padEnd(14, "7").slice(0, 14);
}

describeRunIf(databaseUrlUji)("PrismaPegawaiRepository (DB uji)", () => {
  let prisma: PrismaClient;
  let repo: PrismaPegawaiRepository;
  let unitId: string;
  let unitLainId: string;
  let unitUrutId: string;
  const pegawaiIds: string[] = [];
  const kodeUnit = `UJI-PGW-${randomUUID().slice(0, 8)}`;

  function dtoPegawai(overrides: Partial<CreatePegawaiDTO> = {}): CreatePegawaiDTO {
    const akhiran = akhiranUnik();
    const dto: CreatePegawaiDTO = {
      id: randomUUID(),
      kinaraUserId: null,
      unitKerjaId: unitId,
      atasanId: null,
      nip: `2099${akhiran}`,
      nipBps: null,
      namaLengkap: `Pegawai Uji ${akhiran}`,
      email: `${akhiran}@uji.invalid`,
      nomorHp: null,
      username: null,
      jabatan: "Staf Uji",
      jabatanPenugasan: null,
      jenisJabatan: "PELAKSANA",
      jenjangJabatanId: null,
      golongan: "III/a",
      golonganId: null,
      eselon: null,
      role: "PEGAWAI",
      status: "AKTIF",
      statusKepegawaian: "PNS",
      tempatLahir: null,
      tanggalLahir: new Date("1990-01-01"),
      jenisKelamin: "LK",
      agama: "Islam",
      alamatAsal: "Jalan Uji No. 1",
      pendidikanTerakhir: "S1",
      tglIjazah: null,
      tmtCpns: null,
      tmtGolongan: null,
      tmtJabatan: null,
      tanggalMasuk: new Date("2020-01-01"),
      foto: null,
      ...overrides,
    };
    pegawaiIds.push(dto.id);
    return dto;
  }

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    repo = new PrismaPegawaiRepository(prisma, new BunPasswordHasher(4));
    const unit = await prisma.unitKerja.create({
      data: { code: kodeUnit, name: "Unit Uji Repo Pegawai" },
    });
    const unitLain = await prisma.unitKerja.create({
      data: { code: `${kodeUnit}X`, name: "Unit Lain Uji Repo Pegawai" },
    });
    const unitUrut = await prisma.unitKerja.create({
      data: { code: `${kodeUnit}U`, name: "Unit Urut Uji Repo Pegawai" },
    });
    unitId = unit.id;
    unitLainId = unitLain.id;
    unitUrutId = unitUrut.id;
  });

  afterAll(async () => {
    // PegawaiChangeLog tidak punya relasi Prisma ke pegawai — hapus per id.
    const units = [unitId, unitLainId, unitUrutId];
    await prisma.pegawaiChangeLog.deleteMany({
      where: { pegawaiId: { in: pegawaiIds } },
    });
    // Akun otomatis ikut dibuat oleh repo.create; FK-nya SET NULL, jadi hapus lebih dulu.
    await prisma.user.deleteMany({ where: { pegawaiId: { in: pegawaiIds } } });
    await prisma.pegawai.deleteMany({ where: { unitKerjaId: { in: units } } });
    await prisma.unitKerja.deleteMany({ where: { id: { in: units } } });
    await prisma.$disconnect();
  });

  it("create menulis changelog UPSERT crud-api dan payload sync tanpa PII", async () => {
    const dto = dtoPegawai({
      alamatAsal: "Jalan Rahasia 1",
      tanggalLahir: new Date("1990-02-03"),
      agama: "Islam",
    });
    const dibuat = await repo.create(dto);
    expect(dibuat.nip).toBe(dto.nip);
    expect(dibuat.namaLengkap).toBe(dto.namaLengkap);
    expect(dibuat.deletedAt).toBeNull();

    const log = await prisma.pegawaiChangeLog.findFirstOrThrow({
      where: { pegawaiId: dto.id },
      orderBy: { id: "desc" },
    });
    expect(log.action).toBe("UPSERT");
    expect(log.source).toBe("crud-api");
    expect(log.nip).toBe(dto.nip);
    const payload = log.payload as Record<string, unknown>;
    expect(payload.namaLengkap).toBe(dto.namaLengkap);
    expect(payload.deleted).toBe(false);
    // Data minimization: PII dan field internal tidak boleh ikut payload sync.
    expect(payload).not.toHaveProperty("alamatAsal");
    expect(payload).not.toHaveProperty("tanggalLahir");
    expect(payload).not.toHaveProperty("agama");
    expect(payload).not.toHaveProperty("role");
    expect(payload).not.toHaveProperty("kinaraUserId");
  });

  it("findByNip/findByKinaraUserId/findByIds mengabaikan baris yang di-soft-delete", async () => {
    const kinara = `kinara-${randomUUID()}`;
    const hidup = dtoPegawai();
    const mati = dtoPegawai({ kinaraUserId: kinara });
    await repo.create(hidup);
    await repo.create(mati);
    await repo.delete(mati.id);

    // Baris masih ada di tabel (tombstone), tapi tidak terlihat lewat repo.
    const barisMati = await prisma.pegawai.findUniqueOrThrow({ where: { id: mati.id } });
    expect(barisMati.deletedAt).not.toBeNull();

    expect((await repo.findByNip(mati.nip))?.id).toBeUndefined();
    expect(await repo.findByNip(hidup.nip)).not.toBeNull();
    expect((await repo.findByKinaraUserId(kinara))?.id).toBeUndefined();

    const hasil = await repo.findByIds([hidup.id, mati.id]);
    expect(hasil.map((p) => p.id)).toEqual([hidup.id]);
  });

  it("findAll memfilter unit/status/atasan, mencari case-insensitive, urut nama asc, dan membagi halaman", async () => {
    // Unit khusus test ini supaya total pasti hanya milik baris di bawah.
    const a1 = await repo.create(dtoPegawai({ namaLengkap: "Uji A 1", unitKerjaId: unitUrutId }));
    const a2 = await repo.create(
      dtoPegawai({ namaLengkap: "Uji A 2", atasanId: a1.id, unitKerjaId: unitUrutId }),
    );
    await repo.create(dtoPegawai({ namaLengkap: "Uji A 3", unitKerjaId: unitUrutId }));
    await repo.create(
      dtoPegawai({ namaLengkap: "Uji A 4", unitKerjaId: unitUrutId, username: `cari.akun.${akhiranUnik()}` }),
    );
    const cuti = await repo.create(
      dtoPegawai({ namaLengkap: "Uji A 5", status: "CUTI", unitKerjaId: unitUrutId }),
    );
    await repo.create(dtoPegawai({ namaLengkap: "Uji B 1", unitKerjaId: unitLainId }));

    const nama = (hasil: { data: { namaLengkap: string }[] }) =>
      hasil.data.map((p) => p.namaLengkap);

    const halaman1 = await repo.findAll({ unitKerjaId: unitUrutId, page: 1, limit: 2 });
    expect(halaman1.total).toBe(5);
    expect(nama(halaman1)).toEqual(["Uji A 1", "Uji A 2"]);

    const halaman2 = await repo.findAll({ unitKerjaId: unitUrutId, page: 2, limit: 2 });
    expect(nama(halaman2)).toEqual(["Uji A 3", "Uji A 4"]);

    const halaman3 = await repo.findAll({ unitKerjaId: unitUrutId, page: 3, limit: 2 });
    expect(nama(halaman3)).toEqual(["Uji A 5"]);

    const cari = await repo.findAll({ unitKerjaId: unitUrutId, search: "uJI a 3" });
    expect(cari.total).toBe(1);
    expect(nama(cari)).toEqual(["Uji A 3"]);

    // Username ikut dicari (permintaan pusat sering berbasis username).
    const cariUsername = await repo.findAll({ unitKerjaId: unitUrutId, search: "CARI.AKUN" });
    expect(nama(cariUsername)).toEqual(["Uji A 4"]);

    const statusCuti = await repo.findAll({ unitKerjaId: unitUrutId, status: "CUTI" });
    expect(statusCuti.total).toBe(1);
    expect(statusCuti.data[0]?.id).toBe(cuti.id);

    const bawahan = await repo.findAll({ unitKerjaId: unitUrutId, atasanId: a1.id });
    expect(bawahan.data.map((p) => p.id)).toEqual([a2.id]);

    const duaUnit = await repo.findAll({
      unitKerjaIds: [unitUrutId, unitLainId],
      limit: 10,
    });
    expect(duaUnit.total).toBe(6);
  });

  it("update mengubah field dan menulis changelog UPSERT baru dengan cursor meningkat", async () => {
    const dto = dtoPegawai();
    await repo.create(dto);
    const sebelum = await prisma.pegawaiChangeLog.findFirstOrThrow({
      where: { pegawaiId: dto.id },
      orderBy: { id: "desc" },
    });

    const baru = await repo.update(dto.id, { namaLengkap: "Nama Baru Uji", nomorHp: "081200000001" });
    expect(baru.namaLengkap).toBe("Nama Baru Uji");

    const log = await prisma.pegawaiChangeLog.findMany({
      where: { pegawaiId: dto.id },
      orderBy: { id: "asc" },
    });
    expect(log).toHaveLength(2);
    expect(log.map((l) => l.action)).toEqual(["UPSERT", "UPSERT"]);
    // Cursor outbox monotonik: entri kedua benar-benar setelah entri pertama.
    expect(log[1]!.id).toBeGreaterThan(sebelum.id);
    expect((log[1]!.payload as Record<string, unknown>).namaLengkap).toBe("Nama Baru Uji");
  });

  it("delete adalah soft delete dan menulis tombstone DELETE dengan deleted=true", async () => {
    const dto = dtoPegawai();
    await repo.create(dto);
    await repo.delete(dto.id);

    const baris = await prisma.pegawai.findUniqueOrThrow({ where: { id: dto.id } });
    expect(baris.deletedAt).not.toBeNull();
    expect(await repo.findById(dto.id)).toBeNull();

    const log = await prisma.pegawaiChangeLog.findFirstOrThrow({
      where: { pegawaiId: dto.id },
      orderBy: { id: "desc" },
    });
    expect(log.action).toBe("DELETE");
    const payload = log.payload as Record<string, unknown>;
    expect(payload.deleted).toBe(true);
    expect(payload.nip).toBe(dto.nip);
  });

  it("create dengan NIP duplikat dipetakan menjadi ConflictError", async () => {
    const pertama = dtoPegawai();
    await repo.create(pertama);
    await expect(repo.create(dtoPegawai({ nip: pertama.nip }))).rejects.toBeInstanceOf(
      ConflictError,
    );
    // NIP bebas dipakai ulang setelah baris pertama di-soft-delete (unique parsial).
    await repo.delete(pertama.id);
    const daurUlang = await repo.create(dtoPegawai({ nip: pertama.nip }));
    expect(daurUlang.nip).toBe(pertama.nip);
  });

  it("kegagalan changelog menggulung balik pegawai (transaksi yang sama)", async () => {
    const dto = dtoPegawai({ foto: "http://bukan-https.example/foto.png" });
    // Foto non-HTTPS ditolak recordPegawaiChange → seluruh transaksi batal.
    await expect(repo.create(dto)).rejects.toBeInstanceOf(ValidationError);
    expect(await prisma.pegawai.findUnique({ where: { id: dto.id } })).toBeNull();
    expect(await prisma.pegawaiChangeLog.findFirst({ where: { pegawaiId: dto.id } })).toBeNull();
  });

  it("create dengan unit kerja tidak dikenal dipetakan menjadi ValidationError (P2003) tanpa changelog", async () => {
    const dto = dtoPegawai({ unitKerjaId: randomUUID() });
    let tertangkap: unknown;
    try {
      await repo.create(dto);
    } catch (error) {
      tertangkap = error;
    }
    expect(tertangkap).toBeInstanceOf(ValidationError);
    expect(await prisma.pegawaiChangeLog.findFirst({ where: { pegawaiId: dto.id } })).toBeNull();
  });
});
