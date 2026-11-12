import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";
import { PrismaPenugasanJabatanRepository } from "@/infrastructure/database/repositories/PrismaPenugasanJabatanRepository";
import { PenugasanJabatan } from "@/core/entities/PenugasanJabatan";

describeRunIf(databaseUrlUji)("PrismaPenugasanJabatanRepository (DB uji)", () => {
  let prisma: PrismaClient;
  const marker = `uji-a-${randomUUID()}`;
  const unit = randomUUID();
  const unitHapus = randomUUID();
  const jabatan = randomUUID();
  const pegawai = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  const formasi = randomUUID();
  const formasiHapus = randomUUID();
  const mulai = new Date("2025-01-01T00:00:00Z");
  const selesai = new Date("2025-12-31T00:00:00Z");
  let repo: PrismaPenugasanJabatanRepository;
  const ids = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  beforeAll(async () => {
    prisma = bukaPrismaUji();
    repo = new PrismaPenugasanJabatanRepository(prisma);
    await prisma.jabatan.create({ data: { id: jabatan, nama: marker, rumpun: marker, jenisJabatan: "PELAKSANA", pimpinanUnit: true } });
    await prisma.unitKerja.createMany({ data: [
      { id: unit, code: marker, name: "Satker sintetis", jabatanKepalaId: jabatan },
      { id: unitHapus, code: `${marker}-hapus`, name: "Satker dihapus", deletedAt: mulai },
    ] });
    for (const [i, id] of pegawai.entries()) {
      await prisma.pegawai.create({ data: {
        id, unitKerjaId: unit, nip: `${marker}-${i}`, email: `${marker}-${i}@example.test`,
        namaLengkap: `Pegawai sintetis ${i}`, jabatan: "Pelaksana", jabatanId: jabatan,
        jenisJabatan: "PELAKSANA", golongan: "III/a", tanggalMasuk: mulai,
        status: i === 1 ? "NON_AKTIF" : "AKTIF", deletedAt: i === 2 ? mulai : null,
      } });
    }
    await prisma.formasiJabatan.createMany({ data: [
      { id: formasi, satkerId: unit, jabatanId: jabatan },
      { id: formasiHapus, satkerId: unit, jabatanId: jabatan, deletedAt: mulai },
    ] });
    for (const [i, id] of ids.entries()) {
      await prisma.penugasanJabatan.create({ data: { id, pegawaiId: pegawai[i === 3 ? 1 : 0]!,
        formasiJabatanId: i === 2 ? formasiHapus : formasi, statusPengisian: "DEFINITIF",
        tglMulai: mulai, tglSelesai: i === 0 || i === 3 ? null : selesai,
        createdAt: new Date(`2025-01-0${i + 1}T00:00:00Z`),
      } });
    }
  });
  afterAll(async () => {
    try {
      
      await prisma.auditLog.deleteMany({ where: { entityId: { in: [unit, unitHapus] } } });
      await prisma.unitKerja.updateMany({ where: { id: { in: [unit, unitHapus] } }, data: { kepalaId: null } });
      await prisma.penugasanJabatan.deleteMany({ where: { pegawaiId: { in: pegawai } } });
      await prisma.formasiJabatan.deleteMany({ where: { id: { in: [formasi, formasiHapus] } } });
      await prisma.pegawai.deleteMany({ where: { id: { in: pegawai } } });
      await prisma.unitKerja.deleteMany({ where: { id: { in: [unit, unitHapus] } } });
      await prisma.jabatan.deleteMany({ where: { id: jabatan } });
    } finally { await prisma.$disconnect(); }
  });
  it("findById memetakan seluruh atribut dan id tak dikenal null", async () => {
    const hasil = await repo.findById(ids[0]!);
    expect(hasil).toBeInstanceOf(PenugasanJabatan);
    expect(hasil?.toJSON()).toEqual({ ...await prisma.penugasanJabatan.findUniqueOrThrow({ where: { id: ids[0] } }), aktif: true });
    expect(await repo.findById(randomUUID())).toBeNull();
  });
  it("findAll menggabungkan filter, urutan terbaru, paginasi dan total", async () => {
    const semua = await repo.findAll({ pegawaiId: pegawai[0], limit: 10 });
    expect(semua.total).toBe(3);
    expect(semua.data.map((r) => r.id)).toEqual([ids[2]!, ids[1]!, ids[0]!]);
    const halaman = await repo.findAll({ pegawaiId: pegawai[0], page: 2, limit: 1 });
    expect(halaman.total).toBe(3);
    expect(halaman.data.map((r) => r.id)).toEqual([ids[1]!]);
    expect((await repo.findAll({ formasiJabatanId: formasi, pegawaiId: pegawai[0], aktif: true })).data.map((r) => r.id)).toEqual([ids[0]!]);
    expect((await repo.findAll({ formasiJabatanId: formasi, pegawaiId: pegawai[0], aktif: false })).data.map((r) => r.id)).toEqual([ids[1]!]);
    expect(await repo.findAll({ pegawaiId: randomUUID() })).toEqual({ data: [], total: 0 });
  });
  it("count aktif memisahkan formasi/pegawai dan mengabaikan riwayat selesai", async () => {
    expect(await repo.countAktifByFormasi(formasi)).toBe(2);
    expect(await repo.countAktifByFormasi(formasiHapus)).toBe(0);
    expect(await repo.countAktifByPegawai(pegawai[0]!)).toBe(1);
    expect(await repo.countAktifByPegawai(randomUUID())).toBe(0);
  });
  it("summary tetap mengembalikan penanda soft delete untuk validasi use case", async () => {
    expect(await repo.findPegawaiSummary(pegawai[2]!)).toEqual({ id: pegawai[2]!, unitKerjaId: unit, status: "AKTIF", deletedAt: mulai });
    expect(await repo.findFormasiSummary(formasiHapus)).toEqual({ id: formasiHapus, satkerId: unit, deletedAt: mulai });
    expect(await repo.findPegawaiSummary(randomUUID())).toBeNull();
    expect(await repo.findFormasiSummary(randomUUID())).toBeNull();
  });
  it("create, update parsial/null dan delete mempertahankan data lalu benar-benar menghapus", async () => {
    const id = randomUUID();
    const hasil = await repo.create({ id, pegawaiId: pegawai[3]!, formasiJabatanId: formasi, statusPengisian: "PENUGASAN", tglMulai: mulai, tglSelesai: null });
    expect(hasil.toJSON()).toEqual({ ...await prisma.penugasanJabatan.findUniqueOrThrow({ where: { id } }), aktif: true });
    expect((await repo.update(id, {})).toJSON()).toEqual(hasil.toJSON());
    const ubah = await repo.update(id, { statusPengisian: "PLT", tglMulai: null, tglSelesai: selesai });
    expect(ubah.toJSON()).toEqual(expect.objectContaining({ statusPengisian: "PLT", tglMulai: null, tglSelesai: selesai, pegawaiId: pegawai[3]!, createdAt: hasil.createdAt }));
    expect((await repo.update(id, { tglSelesai: null })).tglSelesai).toBeNull();
    await repo.delete(id);
    expect(await prisma.penugasanJabatan.findUnique({ where: { id } })).toBeNull();
    // perilaku saat ini: update/delete meneruskan P2025 mentah (isu #69).
    await expect(repo.update(randomUUID(), {})).rejects.toMatchObject({ code: "P2025" });
    await expect(repo.delete(randomUUID())).rejects.toMatchObject({ code: "P2025" });
  });
});
