/**
 * Integration test PrismaRencanaPenugasanRepository (kelompok G2 —
 * perencanaan/ABK). Menegaskan mapping entity, aturan scope satu ujung
 * (formasi.satkerId ATAU pegawai.unitKerjaId), soft delete, update parsial,
 * serta transaksi realisasi: penutupan penugasan lama H-1, penugasan baru
 * DEFINITIF, perpindahan satker + outbox PegawaiChangeLog, dan guard
 * idempotensi (ConflictError pada realisasi kedua).
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { ConflictError } from "@/core/errors/domain-error";
import { PrismaRencanaPenugasanRepository } from "@/infrastructure/database/repositories/PrismaRencanaPenugasanRepository";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

const sfx = randomUUID().slice(0, 8);
const tanggal = (iso: string) => new Date(iso);

/** NIP palsu 18 digit — data sintetis, bukan PII nyata. */
const nipAcak = () => `9${String(Math.floor(Math.random() * 1e17)).padStart(17, "0")}`;

describeRunIf(databaseUrlUji)("PrismaRencanaPenugasanRepository (DB uji)", () => {
  let prisma: PrismaClient;
  let repo: PrismaRencanaPenugasanRepository;
  let satkerA: string;
  let satkerB: string;
  let pegawai1: string;
  let pegawai2: string;
  let formasiA: string;
  let formasiB: string;
  const periodeDibuat: string[] = [];
  let periodeId: string;
  let nip1: string;
  let nip2: string;
  const idRencana = {} as Record<string, string>;

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    repo = new PrismaRencanaPenugasanRepository(prisma);
    satkerA = (await prisma.unitKerja.create({ data: { code: `g2rp-${sfx}-a`, name: `Satker A ${sfx}` } })).id;
    satkerB = (await prisma.unitKerja.create({ data: { code: `g2rp-${sfx}-b`, name: `Satker B ${sfx}` } })).id;
    const jabatan = await prisma.jabatan.create({
      data: { nama: `Pengolah Data ${sfx}`, rumpun: `Pengolah Data ${sfx}`, jenisJabatan: "PELAKSANA" },
    });
    formasiA = (await prisma.formasiJabatan.create({ data: { satkerId: satkerA, jabatanId: jabatan.id } })).id;
    formasiB = (await prisma.formasiJabatan.create({ data: { satkerId: satkerB, jabatanId: jabatan.id } })).id;
    nip1 = nipAcak();
    nip2 = nipAcak();
    pegawai1 = (await prisma.pegawai.create({
      data: { nip: nip1, namaLengkap: `Agus Rencana ${sfx}`, email: `g2rp-a-${sfx}@uji.local`, unitKerjaId: satkerA, jabatan: "Pengolah Data", jenisJabatan: "PELAKSANA", golongan: "III/a", tanggalMasuk: tanggal("2020-01-01") },
    })).id;
    pegawai2 = (await prisma.pegawai.create({
      data: { nip: nip2, namaLengkap: `Budi Rencana ${sfx}`, email: `g2rp-b-${sfx}@uji.local`, unitKerjaId: satkerA, jabatan: "Pengolah Data", jenisJabatan: "PELAKSANA", golongan: "III/a", tanggalMasuk: tanggal("2020-01-01") },
    })).id;
    // Periode global unik (tahun, semester) — hanya buat bila belum ada, catat
    // id yang kita buat supaya afterAll tidak menghapus milik berkas lain.
    const existing = await prisma.periodePerencanaan.findFirst({ where: { tahun: 2031, semester: 1 } });
    periodeId = existing?.id ?? (await prisma.periodePerencanaan.create({
      data: { tahun: 2031, semester: 1, tanggalMulai: tanggal("2031-01-01"), tanggalSelesai: tanggal("2031-06-30") },
    })).id;
    if (!existing) periodeDibuat.push(periodeId);
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.pegawaiChangeLog.deleteMany({ where: { pegawaiId: { in: [pegawai1, pegawai2] } } });
    await prisma.rencanaPenugasan.deleteMany({ where: { periodeId } });
    if (periodeDibuat.length > 0) {
      await prisma.periodePerencanaan.deleteMany({ where: { id: { in: periodeDibuat } } });
    }
    await prisma.penugasanJabatan.deleteMany({ where: { pegawaiId: { in: [pegawai1, pegawai2] } } });
    await prisma.pegawai.deleteMany({ where: { id: { in: [pegawai1, pegawai2] } } });
    await prisma.formasiJabatan.deleteMany({ where: { id: { in: [formasiA, formasiB] } } });
    await prisma.jabatan.deleteMany({ where: { nama: `Pengolah Data ${sfx}` } });
    await prisma.unitKerja.deleteMany({ where: { id: { in: [satkerA, satkerB] } } });
    await prisma.$disconnect();
  });

  function buatDto(nama: string, data: Partial<Parameters<typeof repo.create>[0]> = {}) {
    const dto = {
      id: randomUUID(),
      tahun: 2031,
      jenis: "MUTASI" as const,
      pegawaiId: pegawai1,
      formasiJabatanId: formasiB,
      periodeId,
      tanggalEfektif: tanggal("2031-03-01"),
      jumlah: 1,
      catatan: `rencana ${nama} ${sfx}`,
      createdById: null,
      ...data,
    };
    idRencana[nama] = dto.id;
    return dto;
  }

  const idsMilikSaya = () => Object.values(idRencana);

  it("create lalu findById memetakan seluruh kolom entity", async () => {
    const dibuat = await repo.create(buatDto("utama", {}));
    expect(dibuat.tahun).toBe(2031);
    expect(dibuat.jenis).toBe("MUTASI");
    expect(dibuat.pegawaiId).toBe(pegawai1);
    expect(dibuat.formasiJabatanId).toBe(formasiB);
    expect(dibuat.periodeId).toBe(periodeId);
    expect(dibuat.tanggalEfektif?.toISOString().slice(0, 10)).toBe("2031-03-01");
    expect(dibuat.jumlah).toBe(1); // constraint rencana_bentuk_kolom: MUTASI wajib jumlah 1
    expect(dibuat.catatan).toBe(`rencana utama ${sfx}`);
    expect(dibuat.deletedAt).toBeNull();
    expect(dibuat.realisasiPada).toBeNull();
    const dicari = await repo.findById(dibuat.id);
    expect(dicari?.catatan).toBe(`rencana utama ${sfx}`);
    expect(await repo.findById(randomUUID())).toBeNull();
  });

  it("findAll: scope satu ujung (formasi ATAU pegawai), baris tanpa relasi gugur dari sisi itu", async () => {
    await repo.create(buatDto("promosi", { jenis: "PROMOSI", pegawaiId: pegawai2 })); // p2 satkerA → formasiB satkerB
    await repo.create(buatDto("keluar", { jenis: "KELUAR", formasiJabatanId: null })); // hanya ujung pegawai (satkerA)
    await repo.create(buatDto("baru", { jenis: "PEGAWAI_BARU", pegawaiId: null, jumlah: 3 })); // hanya ujung formasi (satkerB)
    await repo.create(buatDto("tua", { tahun: 2030, pegawaiId: pegawai2 })); // untuk urutan tahun desc

    const dariSatkerA = await repo.findAll({ satkerIds: [satkerA] });
    const terlihatA = dariSatkerA.data.map((r) => r.id).filter((id) => idsMilikSaya().includes(id));
    expect(terlihatA.sort()).toEqual([idRencana.utama, idRencana.promosi, idRencana.keluar, idRencana.tua].sort());

    const dariSatkerB = await repo.findAll({ satkerIds: [satkerB] });
    const terlihatB = dariSatkerB.data.map((r) => r.id).filter((id) => idsMilikSaya().includes(id));
    expect(terlihatB.sort()).toEqual([idRencana.utama, idRencana.promosi, idRencana.baru, idRencana.tua].sort());

    // Scope kosong tidak boleh jadi query tanpa batas.
    const kosong = await repo.findAll({ satkerIds: [] });
    expect(kosong.data.map((r) => r.id).filter((id) => idsMilikSaya().includes(id))).toEqual([]);

    const perJenis = await repo.findAll({ jenis: "PEGAWAI_BARU" });
    const baru = perJenis.data.filter((r) => idsMilikSaya().includes(r.id));
    expect(baru.map((r) => r.id)).toEqual([idRencana.baru]);
    expect(baru[0].jumlah).toBe(3);

    const perPeriode = await repo.findAll({ periodeId });
    expect(perPeriode.data.map((r) => r.id).filter((id) => idsMilikSaya().includes(id))).toHaveLength(5);

    // Urutan tahun desc: baris tahun 2030 paling akhir.
    const urutan = perPeriode.data.map((r) => r.id).filter((id) => idsMilikSaya().includes(id));
    expect(urutan[urutan.length - 1]).toBe(idRencana.tua);

    const halaman = await repo.findAll({ periodeId, page: 1, limit: 2 });
    expect(halaman.data).toHaveLength(2);
    expect(halaman.total).toBeGreaterThanOrEqual(5);
  });

  it("delete adalah soft delete: findById null tetapi baris fisik tetap ada", async () => {
    const dihapus = await repo.create(buatDto("hapus", { jenis: "PEGAWAI_BARU", pegawaiId: null, formasiJabatanId: formasiA }));
    await repo.delete(dihapus.id);
    expect(await repo.findById(dihapus.id)).toBeNull();
    const fisik = await prisma.rencanaPenugasan.findUniqueOrThrow({ where: { id: dihapus.id } });
    expect(fisik.deletedAt).not.toBeNull();
    const masihAda = await repo.findAll({ periodeId });
    expect(masihAda.data.map((r) => r.id)).not.toContain(dihapus.id);
  });

  it("findPegawaiSummary dan findFormasiSummary mengembalikan kolom scope", async () => {
    const ringkasPegawai = await repo.findPegawaiSummary(pegawai1);
    expect(ringkasPegawai).toMatchObject({ id: pegawai1, unitKerjaId: satkerA, deletedAt: null });
    const ringkasFormasi = await repo.findFormasiSummary(formasiB);
    expect(ringkasFormasi).toMatchObject({ id: formasiB, satkerId: satkerB, deletedAt: null });
    expect(await repo.findPegawaiSummary(randomUUID())).toBeNull();
  });

  it("update parsial hanya mengubah field yang dikirim", async () => {
    // PEGAWAI_BARU: satu-satunya jenis yang boleh jumlah > 1 (cek rencana_bentuk_kolom).
    const rencana = await repo.create(buatDto("update", { jenis: "PEGAWAI_BARU", pegawaiId: null, formasiJabatanId: formasiA, tahun: 2032, jumlah: 1, catatan: "awal", tanggalEfektif: tanggal("2031-05-01") }));
    const diubah = await repo.update(rencana.id, { jumlah: 5, catatan: null });
    expect(diubah.jumlah).toBe(5);
    expect(diubah.catatan).toBeNull();
    // tanggalEfektif tidak dikirim → tidak berubah.
    expect(diubah.tanggalEfektif?.toISOString().slice(0, 10)).toBe("2031-05-01");
  });

  it("realisasi MUTASI lintas satker: tutup penugasan lama H-1, buat penugasan baru, pindah satker + outbox", async () => {
    // Rencana "utama" (dibuat test pertama) — realisasikan sekarang.
    await prisma.penugasanJabatan.create({
      data: { formasiJabatanId: formasiA, pegawaiId: pegawai1, statusPengisian: "DEFINITIF", tglMulai: tanggal("2030-01-01"), tglSelesai: null },
    });
    const hasil = await repo.realisasi({
      id: idRencana.utama, pegawaiId: pegawai1, formasiJabatanId: formasiB, satkerFormasi: satkerB,
      tanggalEfektif: tanggal("2031-03-01"), realisasiPada: tanggal("2031-03-01T02:00:00Z"),
    });
    expect(hasil.penugasanBaruId).not.toBeNull();

    // Penugasan lama ditutup H-1 tanggal efektif.
    const lama = await prisma.penugasanJabatan.findFirstOrThrow({
      where: { pegawaiId: pegawai1, formasiJabatanId: formasiA },
    });
    expect(lama.tglSelesai?.toISOString().slice(0, 10)).toBe("2031-02-28");

    // Penugasan baru DEFINITIF mulai tanggal efektif, belum selesai.
    const baru = await prisma.penugasanJabatan.findUniqueOrThrow({ where: { id: hasil.penugasanBaruId! } });
    expect(baru).toMatchObject({ formasiJabatanId: formasiB, pegawaiId: pegawai1, statusPengisian: "DEFINITIF", tglSelesai: null });
    expect(baru.tglMulai?.toISOString().slice(0, 10)).toBe("2031-03-01");

    // Rencana ditandai tereksekusi dan terhubung ke penugasan baru.
    const rencana = await prisma.rencanaPenugasan.findUniqueOrThrow({ where: { id: idRencana.utama } });
    expect(rencana.realisasiPada).not.toBeNull();
    expect(rencana.realisasiPenugasanId).toBe(hasil.penugasanBaruId);

    // Pegawai pindah satker DAN outbox changelog ditulis (pola transactional outbox).
    const p1 = await prisma.pegawai.findUniqueOrThrow({ where: { id: pegawai1 } });
    expect(p1.unitKerjaId).toBe(satkerB);
    const changelog = await prisma.pegawaiChangeLog.findMany({ where: { pegawaiId: pegawai1 } });
    expect(changelog).toHaveLength(1);
    expect(changelog[0]).toMatchObject({ action: "UPSERT", source: "crud-api", nip: nip1 });
  });

  it("realisasi kedua pada rencana yang sama ditolak ConflictError (guard idempotensi)", async () => {
    await expect(
      repo.realisasi({
        id: idRencana.utama, pegawaiId: pegawai1, formasiJabatanId: formasiB, satkerFormasi: satkerB,
        tanggalEfektif: tanggal("2031-04-01"), realisasiPada: tanggal("2031-04-01T02:00:00Z"),
      })
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("realisasi KELUAR: tanpa penugasan baru, penugasan aktif lama tetap ditutup", async () => {
    await prisma.penugasanJabatan.create({
      data: { formasiJabatanId: formasiA, pegawaiId: pegawai2, statusPengisian: "DEFINITIF", tglMulai: tanggal("2030-01-01"), tglSelesai: null },
    });
    const hasil = await repo.realisasi({
      id: idRencana.keluar, pegawaiId: pegawai2, formasiJabatanId: null, satkerFormasi: null,
      tanggalEfektif: tanggal("2031-01-01"), realisasiPada: tanggal("2031-01-01T02:00:00Z"),
    });
    expect(hasil.penugasanBaruId).toBeNull();
    expect(await prisma.penugasanJabatan.count({ where: { pegawaiId: pegawai2, tglSelesai: null } })).toBe(0);
    const rencana = await prisma.rencanaPenugasan.findUniqueOrThrow({ where: { id: idRencana.keluar } });
    expect(rencana.realisasiPada).not.toBeNull();
    expect(rencana.realisasiPenugasanId).toBeNull();
    // Pegawai tetap di satkernya — tidak ada perpindahan untuk KELUAR.
    expect((await prisma.pegawai.findUniqueOrThrow({ where: { id: pegawai2 } })).unitKerjaId).toBe(satkerA);
  });
});
