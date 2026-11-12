import { randomInt, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import type { AkBulananUpsertData } from "@/core/repositories/IAkBulananStore";
import { PrismaAkBulananStore } from "@/infrastructure/database/repositories/PrismaAkBulananStore";
import { PrismaPenilaianMutasiRepository } from "@/infrastructure/database/repositories/PrismaPenilaianMutasiRepository";
import { PrismaPeriodeKenaikanPangkatRepository } from "@/infrastructure/database/repositories/PrismaPeriodeKenaikanPangkatRepository";
import { PrismaProfilPengembanganRepository } from "@/infrastructure/database/repositories/PrismaProfilPengembanganRepository";
import { PrismaTugasBelajarQuery } from "@/infrastructure/database/repositories/PrismaTugasBelajarQuery";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

describeRunIf(databaseUrlUji)("Repo kenaikan pangkat, penilaian, dan profil (DB uji)", () => {
  let prisma: PrismaClient;
  const marker = randomUUID();
  const tahunPeriode = randomInt(3000, 9000);
  const unitId = randomUUID();
  const jenjangId = randomUUID();
  const predikatId = randomUUID();
  const pegawaiIds: string[] = [randomUUID(), randomUUID(), randomUUID()];
  const periodeIds: string[] = [];
  const akIds: string[] = [];
  const parameterIds: string[] = [randomUUID(), randomUUID()];
  const [pegawaiId, tanpaProfilId, terhapusId] = pegawaiIds as [string, string, string];
  const profil = {
    pegawaiId, statusPasangan: "Single", statusOrangTua: "Ada",
    pengalamanKetuaTim: true, pengelolaAnggaran: true, agenPerubahan: "CC",
    statusIst: "IST", statusTbIb: "TB",
  };

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    await prisma.unitKerja.create({ data: { id: unitId, code: marker, name: "Unit sintetis B" } });
    await prisma.jenjangJabatan.create({ data: { id: jenjangId, nama: marker, kategori: "KEAHLIAN", koefisienTahunan: 25.5 } });
    await prisma.predikatSkp.create({ data: { id: predikatId, nama: marker, nilaiSkp: 91, pengali: 1.25 } });
    for (const id of pegawaiIds) {
      await prisma.pegawai.create({ data: {
        id, unitKerjaId: unitId, nip: randomUUID().replace(/\D/g, "").slice(0, 18).padEnd(18, "0"),
        email: `${id}@uji.test`, namaLengkap: "Pegawai sintetis B", jabatan: "Staf",
        jenisJabatan: "PELAKSANA", golongan: "III/a", tanggalMasuk: new Date("2020-01-01"),
        jenjangJabatanId: id === pegawaiId ? jenjangId : null,
        deletedAt: id === terhapusId ? new Date() : null,
      } });
    }
    await prisma.profilPengembangan.create({ data: { ...profil, pegawaiId: terhapusId } });
    await prisma.parameterPoin.createMany({ data: [
      { id: parameterIds[0]!, modul: "TBIB", kriteria: marker, label: "Sudah", nilaiMin: 2, nilaiMax: 4, poin: 7.5 },
      { id: parameterIds[1]!, modul: "MUTASI", kriteria: marker, poin: 99 },
    ] });
  });

  afterAll(async () => {
    try {
      await prisma.auditLog.deleteMany({ where: { entity: "ak_bulanan", entityId: { in: akIds } } });
      await prisma.akBulanan.deleteMany({ where: { pegawaiId: { in: pegawaiIds } } });
      await prisma.penilaianMutasi.deleteMany({ where: { pegawaiId: { in: pegawaiIds } } });
      await prisma.profilPengembangan.deleteMany({ where: { pegawaiId: { in: pegawaiIds } } });
      await prisma.parameterPoin.deleteMany({ where: { id: { in: parameterIds } } });
      await prisma.periodeKenaikanPangkat.deleteMany({ where: { id: { in: periodeIds } } });
      await prisma.pegawai.deleteMany({ where: { id: { in: pegawaiIds } } });
      await prisma.predikatSkp.deleteMany({ where: { id: predikatId } });
      await prisma.jenjangJabatan.deleteMany({ where: { id: jenjangId } });
      await prisma.unitKerja.deleteMany({ where: { id: unitId } });
    } finally {
      await prisma.$disconnect();
    }
  });

  describe("PrismaAkBulananStore", () => {
    it("koefisien dan pengali diproyeksikan, pegawai soft delete tidak ditemukan", async () => {
      const repo = new PrismaAkBulananStore(prisma);
      expect(await repo.findPegawaiKoefisien(pegawaiId)).toEqual({ jenjangJabatan: { koefisienTahunan: 25.5 } });
      expect(await repo.findPegawaiKoefisien(tanpaProfilId)).toEqual({ jenjangJabatan: null });
      expect(await repo.findPegawaiKoefisien(terhapusId)).toBeNull();
      expect(await repo.findPegawaiKoefisien(randomUUID())).toBeNull();
      expect(await repo.findPredikatPengali(predikatId)).toEqual({ pengali: 1.25 });
      expect(await repo.findPredikatPengali(randomUUID())).toBeNull();
    });

    it("upsert mempertahankan identitas/pembuat, query ringkas memakai tiga kunci, audit tersimpan", async () => {
      const repo = new PrismaAkBulananStore(prisma);
      const id = randomUUID();
      akIds.push(id);
      const data: AkBulananUpsertData = {
        pegawaiId, tahun: 2093, bulan: 1, predikatSkpId: predikatId,
        akManual: 2.5, akFinal: 3.5, sumberAk: "SKP", catatan: "awal", createdBy: marker, existingId: id,
      };
      const awal = await repo.upsertDenganAudit(data, { action: "CREATE", actorId: marker, before: null, after: { akFinal: 3.5 } });
      expect(awal).toEqual(await prisma.akBulanan.findUniqueOrThrow({ where: { id } }));
      expect(awal.id).toBe(id);
      const hasil = await repo.upsertDenganAudit({ ...data, existingId: null, predikatSkpId: null, akManual: null, akFinal: 0, sumberAk: "MANUAL", catatan: null, createdBy: "lain" }, {
        action: "UPDATE", actorId: marker, before: { akFinal: 3.5 }, after: { akFinal: 0 },
      });
      expect(hasil).toMatchObject({ id, predikatSkpId: null, akManual: null, akFinal: 0, sumberAk: "MANUAL", catatan: null, createdBy: marker, createdAt: awal.createdAt });
      expect(await prisma.akBulanan.count({ where: { pegawaiId, tahun: 2093, bulan: 1 } })).toBe(1);
      expect(await repo.findAkBulananRingkas(pegawaiId, 2093, 1)).toEqual({ id, akFinal: 0, sumberAk: "MANUAL", akManual: null });
      expect(await repo.findAkBulananRingkas(pegawaiId, 2093, 2)).toBeNull();
      expect(await repo.findAkBulananRingkas(pegawaiId, 2094, 1)).toBeNull();
      expect(await repo.findAkBulananRingkas(tanpaProfilId, 2093, 1)).toBeNull();
      const audit = await prisma.auditLog.findMany({ where: { entity: "ak_bulanan", entityId: id } });
      expect(audit).toHaveLength(2);
      expect(audit.find((r) => r.action === "CREATE")).toMatchObject({ actorId: marker, before: null, after: { akFinal: 3.5 } });
      expect(audit.find((r) => r.action === "UPDATE")).toMatchObject({ before: { akFinal: 3.5 }, after: { akFinal: 0 } });
      await repo.deleteDenganAudit(id, { actorId: marker, before: { akFinal: 0 } });
      expect(await repo.findAkBulananRingkas(pegawaiId, 2093, 1)).toBeNull();
      expect(await prisma.auditLog.findMany({ where: { entityId: id, action: "DELETE" } })).toMatchObject([{ actorId: marker, before: { akFinal: 0 }, after: null }]);
      // perilaku saat ini: penghapusan ID hilang mengeluarkan P2025 mentah.
      await expect(repo.deleteDenganAudit(id, { actorId: null, before: null })).rejects.toMatchObject({ code: "P2025" });
      expect(await prisma.auditLog.count({ where: { entityId: id } })).toBe(3);
    });

    it("create tanpa existingId membuat UUID dan FK gagal tidak meninggalkan audit", async () => {
      const repo = new PrismaAkBulananStore(prisma);
      const data: AkBulananUpsertData = { pegawaiId, tahun: 2093, bulan: 3, predikatSkpId: null, akManual: 2, akFinal: 2, sumberAk: "MANUAL", catatan: null, createdBy: null, existingId: null };
      const dibuat = await repo.upsertDenganAudit(data, { action: "CREATE", actorId: null, before: null, after: null });
      akIds.push(dibuat.id);
      expect(dibuat.id).toMatch(/^[0-9a-f-]{36}$/);
      expect(await prisma.auditLog.findMany({ where: { entityId: dibuat.id } })).toMatchObject([{ actorId: null, before: null, after: null }]);
      const gagalId = randomUUID();
      akIds.push(gagalId);
      // perilaku saat ini: FK tidak dikenal mengeluarkan P2003 mentah.
      await expect(repo.upsertDenganAudit({ ...data, bulan: 4, existingId: gagalId, predikatSkpId: randomUUID() }, { action: "CREATE", actorId: null, before: null, after: null })).rejects.toMatchObject({ code: "P2003" });
      expect(await prisma.akBulanan.findUnique({ where: { id: gagalId } })).toBeNull();
      expect(await prisma.auditLog.count({ where: { entityId: gagalId } })).toBe(0);
    });
  });

  describe("PrismaPenilaianMutasiRepository", () => {
    it("upsert kunci sama memetakan seluruh field dan tidak menduplikasi", async () => {
      const repo = new PrismaPenilaianMutasiRepository(prisma);
      const data = { pegawaiId, periode: marker, totalPoin: 12.5, jenisMutasi: "Internal", pengajuanMutasi: "Diajukan" };
      const awal = await repo.upsert(data);
      expect(awal.toJSON()).toEqual(await prisma.penilaianMutasi.findUniqueOrThrow({ where: { id: awal.id } }));
      const hasil = await repo.upsert({ ...data, totalPoin: 0, jenisMutasi: null, pengajuanMutasi: null });
      expect(hasil.toJSON()).toMatchObject({ ...data, id: awal.id, totalPoin: 0, jenisMutasi: null, pengajuanMutasi: null, createdAt: awal.createdAt });
      expect((await repo.findById(hasil.id))?.toJSON()).toEqual(hasil.toJSON());
      expect(await repo.findById(randomUUID())).toBeNull();
      expect(await prisma.penilaianMutasi.count({ where: { pegawaiId, periode: marker } })).toBe(1);
    });

    it("filter pegawai/periode independen dan gabungan, urutan poin turun serta paginasi", async () => {
      const repo = new PrismaPenilaianMutasiRepository(prisma);
      for (const [id, periode, totalPoin] of [[pegawaiId, `${marker}-2`, 80.5], [pegawaiId, `${marker}-3`, 40], [tanpaProfilId, marker, 100]] as const) {
        await repo.upsert({ pegawaiId: id, periode, totalPoin, jenisMutasi: null, pengajuanMutasi: null });
      }
      const perPegawai = await repo.findAll({ pegawaiId });
      expect(perPegawai.data.map((r) => r.totalPoin)).toEqual([80.5, 40, 0]);
      expect(perPegawai.total).toBe(3);
      const perPeriode = await repo.findAll({ periode: marker });
      expect(perPeriode.data.map((r) => r.pegawaiId)).toEqual([tanpaProfilId, pegawaiId]);
      expect(perPeriode.total).toBe(2);
      const gabungan = await repo.findAll({ pegawaiId, periode: marker });
      expect(gabungan.data.map((r) => r.totalPoin)).toEqual([0]);
      expect(gabungan.total).toBe(1);
      const kedua = await repo.findAll({ pegawaiId, page: 2, limit: 1 });
      expect(kedua.data.map((r) => r.totalPoin)).toEqual([40]);
      expect(kedua.total).toBe(3);
      expect(await repo.findAll({ pegawaiId, page: 4, limit: 1 })).toEqual({ data: [], total: 3 });
      expect(await repo.findAll({ pegawaiId: randomUUID() })).toEqual({ data: [], total: 0 });
    });

    it("delete fisik dan penolakan FK tidak membuat baris", async () => {
      const repo = new PrismaPenilaianMutasiRepository(prisma);
      const data = { pegawaiId: tanpaProfilId, periode: `${marker}-hapus`, totalPoin: 3, jenisMutasi: null, pengajuanMutasi: null };
      const dibuat = await repo.upsert(data);
      await repo.delete(dibuat.id);
      expect(await repo.findById(dibuat.id)).toBeNull();
      // perilaku saat ini: P2025/P2003 mentah belum dipetakan repo.
      await expect(repo.delete(dibuat.id)).rejects.toMatchObject({ code: "P2025" });
      const hilangId = randomUUID();
      await expect(repo.upsert({ ...data, pegawaiId: hilangId })).rejects.toMatchObject({ code: "P2003" });
      expect(await prisma.penilaianMutasi.count({ where: { pegawaiId: hilangId } })).toBe(0);
    });
  });

  describe("PrismaPeriodeKenaikanPangkatRepository", () => {
    it("save create/update dan findById memetakan field termasuk null", async () => {
      const repo = new PrismaPeriodeKenaikanPangkatRepository(prisma);
      const awal = await repo.save({ tahun: tahunPeriode, nama: marker, tanggalEfektif: new Date(`${tahunPeriode}-01-01`), aktif: true, catatan: "awal", createdBy: marker });
      periodeIds.push(awal.id);
      expect(awal.toJSON()).toEqual(await prisma.periodeKenaikanPangkat.findUniqueOrThrow({ where: { id: awal.id } }));
      const data = { id: awal.id, tahun: tahunPeriode, nama: `${marker}-ubah`, tanggalEfektif: new Date(`${tahunPeriode}-02-01`), aktif: false, catatan: null, createdBy: null };
      const hasil = await repo.save(data);
      expect(hasil.toJSON()).toMatchObject({ ...data, createdAt: awal.toJSON().createdAt });
      expect((await repo.findById(awal.id))?.toJSON()).toEqual(hasil.toJSON());
      expect(await repo.findById(randomUUID())).toBeNull();
    });

    it("filter false bukan tanpa filter, tahun terpisah, urutan efektif naik", async () => {
      const repo = new PrismaPeriodeKenaikanPangkatRepository(prisma);
      for (const [tahun, tanggal, aktif] of [[tahunPeriode, `${tahunPeriode}-04-01`, true], [tahunPeriode, `${tahunPeriode}-03-01`, false], [tahunPeriode + 1, `${tahunPeriode + 1}-01-01`, false]] as const) {
        const row = await repo.save({ tahun, nama: marker, tanggalEfektif: new Date(tanggal), aktif, catatan: null, createdBy: null });
        periodeIds.push(row.id);
      }
      const milikUji = (rows: Awaited<ReturnType<typeof repo.findAll>>) => rows.filter((r) => periodeIds.includes(r.id));
      expect(milikUji(await repo.findAll({ tahun: tahunPeriode })).map((r) => r.toJSON().tanggalEfektif.toISOString().slice(0, 10))).toEqual([`${tahunPeriode}-02-01`, `${tahunPeriode}-03-01`, `${tahunPeriode}-04-01`]);
      expect(milikUji(await repo.findAll({ tahun: tahunPeriode, aktif: false })).map((r) => r.id)).toEqual(periodeIds.slice(0, 1).concat(periodeIds[2]!));
      expect(milikUji(await repo.findAll({ aktif: true })).map((r) => r.id)).toEqual([periodeIds[1]!]);
      expect(milikUji(await repo.findAll({}))).toHaveLength(4);
    });

    it("delete fisik, update/delete ID hilang ditolak", async () => {
      const repo = new PrismaPeriodeKenaikanPangkatRepository(prisma);
      const id = periodeIds[3]!;
      await repo.delete(id);
      expect(await repo.findById(id)).toBeNull();
      // perilaku saat ini: ID hilang mengeluarkan P2025 mentah.
      await expect(repo.delete(id)).rejects.toMatchObject({ code: "P2025" });
      await expect(repo.save({ id, tahun: tahunPeriode + 1, nama: marker, tanggalEfektif: new Date(`${tahunPeriode + 1}-01-01`), aktif: false, catatan: null, createdBy: null })).rejects.toMatchObject({ code: "P2025" });
    });
  });

  describe("PrismaProfilPengembanganRepository", () => {
    it("profil tidak ada menghasilkan null, upsert memetakan seluruh field", async () => {
      const repo = new PrismaProfilPengembanganRepository(prisma);
      expect(await repo.findByPegawaiId(pegawaiId)).toBeNull();
      expect(await repo.findByPegawaiId(randomUUID())).toBeNull();
      const dibuat = await repo.upsert(profil);
      expect(dibuat.toJSON()).toMatchObject(profil);
      expect(dibuat.toJSON()).toEqual(await prisma.profilPengembangan.findUniqueOrThrow({ where: { pegawaiId } }));
      expect((await repo.findByPegawaiId(pegawaiId))?.toJSON()).toEqual(dibuat.toJSON());
      expect(await repo.findByPegawaiId(tanpaProfilId)).toBeNull();
    });

    it("update semua field menjadi false/null tidak menduplikasi atau mengubah identitas", async () => {
      const repo = new PrismaProfilPengembanganRepository(prisma);
      const awal = await repo.findByPegawaiId(pegawaiId);
      const data = { pegawaiId, statusPasangan: null, statusOrangTua: null, pengalamanKetuaTim: false, pengelolaAnggaran: false, agenPerubahan: null, statusIst: null, statusTbIb: null };
      const hasil = await repo.upsert(data);
      expect(hasil.toJSON()).toMatchObject({ ...data, id: awal!.id, createdAt: awal!.toJSON().createdAt });
      expect(await prisma.profilPengembangan.count({ where: { pegawaiId } })).toBe(1);
      // Repo profil sendiri tidak menerapkan filter soft delete pegawai.
      expect((await repo.findByPegawaiId(terhapusId))?.toJSON()).toMatchObject({ ...profil, pegawaiId: terhapusId });
    });

    it("FK pegawai hilang ditolak tanpa profil yatim", async () => {
      const repo = new PrismaProfilPengembanganRepository(prisma);
      const id = randomUUID();
      // perilaku saat ini: FK mengeluarkan P2003 mentah.
      await expect(repo.upsert({ ...profil, pegawaiId: id })).rejects.toMatchObject({ code: "P2003" });
      expect(await repo.findByPegawaiId(id)).toBeNull();
    });
  });

  describe("PrismaTugasBelajarQuery", () => {
    it("proyeksi profil tepat dan pegawai soft delete/tidak dikenal disembunyikan", async () => {
      const repo = new PrismaTugasBelajarQuery(prisma);
      await new PrismaProfilPengembanganRepository(prisma).upsert(profil);
      expect(await repo.findPegawaiAktifDenganProfil(pegawaiId)).toEqual({ profilPengembangan: { pengalamanKetuaTim: true, pengelolaAnggaran: true, agenPerubahan: "CC", statusIst: "IST" } });
      expect(await repo.findPegawaiAktifDenganProfil(tanpaProfilId)).toEqual({ profilPengembangan: null });
      expect(await repo.findPegawaiAktifDenganProfil(terhapusId)).toBeNull();
      expect(await repo.findPegawaiAktifDenganProfil(randomUUID())).toBeNull();
    });

    it("parameter hanya modul TBIB dengan mapping lengkap, daftar ID hanya nondeleted", async () => {
      const repo = new PrismaTugasBelajarQuery(prisma);
      const parameter = (await repo.findParameterPoinTbib()).filter((r) => parameterIds.includes(r.id));
      expect(parameter).toEqual([await prisma.parameterPoin.findUniqueOrThrow({ where: { id: parameterIds[0]! } })]);
      const ids = await repo.findPegawaiAktifIds();
      expect(ids.filter((id) => pegawaiIds.includes(id)).sort()).toEqual([pegawaiId, tanpaProfilId].sort());
      expect(ids).not.toContain(terhapusId);
    });
  });
});
