import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";
import { PrismaKeanggotaanTimRepository } from "@/infrastructure/database/repositories/PrismaKeanggotaanTimRepository";
import { KeanggotaanTim } from "@/core/entities/KeanggotaanTim";

describeRunIf(databaseUrlUji)("PrismaKeanggotaanTimRepository (DB uji)", () => {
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
  let repo: PrismaKeanggotaanTimRepository;
  const tim = [randomUUID(), randomUUID()];
  const fungsi = randomUUID();
  const anggota = randomUUID();
  const ketuaHapus = randomUUID();
  const ids = Array.from({ length: 8 }, () => randomUUID());
  beforeAll(async () => {
    prisma = bukaPrismaUji();
    repo = new PrismaKeanggotaanTimRepository(prisma);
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
    await prisma.fungsiTim.create({ data: { id: fungsi, kode: marker, nama: "Fungsi sintetis" } });
    await prisma.timKerja.createMany({ data: [
      { id: tim[0]!, nama: "Tim sintetis", fungsiTimId: fungsi, berlakuPadaJenisSatker: [] },
      { id: tim[1]!, nama: "Tim tanpa fungsi", berlakuPadaJenisSatker: [] },
    ] });
    // Katalog kanonis template hanya dibaca, bukan diubah/dihapus.
    const ketua = (await prisma.jabatanPenugasan.findFirstOrThrow({ where: { kode: "KETUA", deletedAt: null } })).id;
    await prisma.jabatanPenugasan.createMany({ data: [
      { id: anggota, kode: marker, nama: "Anggota sintetis" },
      { id: ketuaHapus, kode: "KETUA", nama: marker, deletedAt: mulai },
    ] });
    const lama = new Date("2024-01-01T00:00:00Z");
    const akhirLama = new Date("2024-12-31T00:00:00Z");
    const rows = [
      { pegawaiId: pegawai[0]!, timKerjaId: tim[0]!, unitKerjaId: unit, jabatanPenugasanId: anggota, tglMulai: mulai, tglSelesai: null },
      { pegawaiId: pegawai[0]!, timKerjaId: tim[0]!, unitKerjaId: unit, jabatanPenugasanId: anggota, tglMulai: lama, tglSelesai: akhirLama },
      { pegawaiId: pegawai[0]!, timKerjaId: tim[1]!, unitKerjaId: unit, jabatanPenugasanId: anggota, tglMulai: new Date("2026-01-01T00:00:00Z"), tglSelesai: null },
      { pegawaiId: pegawai[1]!, timKerjaId: tim[0]!, unitKerjaId: unit, jabatanPenugasanId: ketua, tglMulai: lama, tglSelesai: selesai },
      { pegawaiId: pegawai[2]!, timKerjaId: tim[0]!, unitKerjaId: unit, jabatanPenugasanId: anggota, tglMulai: mulai, tglSelesai: null },
      { pegawaiId: pegawai[3]!, timKerjaId: tim[0]!, unitKerjaId: unitHapus, jabatanPenugasanId: ketua, tglMulai: mulai, tglSelesai: null },
      { pegawaiId: pegawai[3]!, timKerjaId: tim[0]!, unitKerjaId: unit, jabatanPenugasanId: ketuaHapus, tglMulai: mulai, tglSelesai: null },
      { pegawaiId: pegawai[1]!, timKerjaId: tim[0]!, unitKerjaId: unit, jabatanPenugasanId: ketua, tglMulai: new Date("2023-01-01T00:00:00Z"), tglSelesai: akhirLama },
    ];
    await prisma.keanggotaanTim.createMany({ data: rows.map((r, i) => ({ ...r, id: ids[i]!, keterangan: `Catatan ${i}`, sumber: "MANUAL" })) });
  });
  afterAll(async () => {
    try {
      await prisma.keanggotaanTim.deleteMany({ where: { pegawaiId: { in: pegawai } } });
      await prisma.timKerja.deleteMany({ where: { id: { in: tim } } });
      await prisma.fungsiTim.deleteMany({ where: { id: fungsi } });
      await prisma.jabatanPenugasan.deleteMany({ where: { id: { in: [anggota, ketuaHapus] } } });
      await prisma.auditLog.deleteMany({ where: { entityId: { in: [unit, unitHapus] } } });
      await prisma.unitKerja.updateMany({ where: { id: { in: [unit, unitHapus] } }, data: { kepalaId: null } });
      await prisma.penugasanJabatan.deleteMany({ where: { pegawaiId: { in: pegawai } } });
      await prisma.formasiJabatan.deleteMany({ where: { id: { in: [formasi, formasiHapus] } } });
      await prisma.pegawai.deleteMany({ where: { id: { in: pegawai } } });
      await prisma.unitKerja.deleteMany({ where: { id: { in: [unit, unitHapus] } } });
      await prisma.jabatan.deleteMany({ where: { id: jabatan } });
    } finally { await prisma.$disconnect(); }
  });
  it("aktif per pegawai menyaring riwayat/soft delete, mengurutkan mulai dan memetakan seluruh kolom", async () => {
    const hasil = await repo.findAktifByPegawai(pegawai[0]!);
    expect(hasil.map((r) => r.id)).toEqual([ids[2]!, ids[0]!]);
    expect(hasil[0]).toBeInstanceOf(KeanggotaanTim);
    expect(hasil[0]!.toJSON()).toEqual(await prisma.keanggotaanTim.findUniqueOrThrow({ where: { id: ids[2] } }));
    expect(await repo.findAktifByPegawai(pegawai[2]!)).toEqual([]);
    expect(await repo.findAktifByPegawai(randomUUID())).toEqual([]);
  });
  it("pencarian pegawai-tim-satker membatasi ketiga kunci dan tanggal selesai", async () => {
    expect((await repo.findAktifByPegawaiTimSatker(pegawai[0]!, tim[0]!, unit))?.id).toBe(ids[0]!);
    expect(await repo.findAktifByPegawaiTimSatker(pegawai[0]!, tim[0]!, unitHapus)).toBeNull();
    expect(await repo.findAktifByPegawaiTimSatker(pegawai[1]!, tim[0]!, unit)).toBeNull();
    expect(await repo.findAktifByPegawaiTimSatker(pegawai[0]!, randomUUID(), unit)).toBeNull();
  });
  it("findByTim membedakan aktif, snapshot batas inklusif dan seluruh riwayat", async () => {
    const semua = await repo.findByTim(tim[0]!, { termasukRiwayat: true });
    expect(semua).toHaveLength(7);
    expect(semua.map((r) => r.tglMulai.getTime())).toEqual(semua.map((r) => r.tglMulai.getTime()).sort((a, b) => b - a));
    expect((await repo.findByTim(tim[0]!, {})).map((r) => r.id).sort()).toEqual([ids[0]!, ids[4]!, ids[5]!, ids[6]!].sort());
    expect((await repo.findByTim(tim[0]!, { pada: new Date("2024-12-31T00:00:00Z") })).map((r) => r.id).sort()).toEqual([ids[1]!, ids[3]!, ids[7]!].sort());
    expect(await repo.findByTim(tim[1]!, { pada: mulai })).toEqual([]);
    expect(await repo.findByTim(randomUUID(), {})).toEqual([]);
  });
  it("riwayat pegawai memproyeksikan tim/fungsi/satker/slot termasuk fungsi null", async () => {
    const hasil = await repo.findRiwayatByPegawai(pegawai[0]!);
    expect(hasil.map((r) => r.keanggotaan.id)).toEqual([ids[2]!, ids[0]!, ids[1]!]);
    expect(hasil[0]).toEqual({ keanggotaan: expect.anything(), timNama: "Tim tanpa fungsi", fungsiKode: null, fungsiNama: null, satkerNama: "Satker sintetis", jabatanPenugasanNama: "Anggota sintetis" });
    expect(hasil[1]).toEqual(expect.objectContaining({ timNama: "Tim sintetis", fungsiKode: marker, fungsiNama: "Fungsi sintetis" }));
    expect(await repo.findRiwayatByPegawai(randomUUID())).toEqual([]);
  });
  it("riwayat tim memproyeksikan nama pegawai dan slot serta tetap menyimpan histori", async () => {
    const hasil = await repo.findRiwayatByTim(tim[0]!);
    expect(hasil).toHaveLength(7);
    expect(hasil.map((r) => r.keanggotaan.tglMulai.getTime())).toEqual(hasil.map((r) => r.keanggotaan.tglMulai.getTime()).sort((a, b) => b - a));
    expect(hasil.find((r) => r.keanggotaan.id === ids[1])).toEqual({ keanggotaan: expect.anything(), pegawaiNama: "Pegawai sintetis 0", satkerNama: "Satker sintetis", jabatanPenugasanNama: "Anggota sintetis" });
    expect(await repo.findRiwayatByTim(randomUUID())).toEqual([]);
  });
  it("slot aktif membatasi tim dan katalog, bukan status soft delete pegawai", async () => {
    expect((await repo.findAktifByTimDanJabatanPenugasan(tim[0]!, anggota)).map((r) => r.id).sort()).toEqual([ids[0]!, ids[4]!].sort());
    expect((await repo.findAktifByTimDanJabatanPenugasan(tim[1]!, anggota)).map((r) => r.id)).toEqual([ids[2]!]);
    expect(await repo.findAktifByTimDanJabatanPenugasan(tim[0]!, randomUUID())).toEqual([]);
  });
  it("ketua tanggal acuan menyaring slot terhapus, satker, pengecualian dan masa berlaku", async () => {
    expect((await repo.findKetuaAktifPada(tim[0]!, unit, pegawai[0]!, mulai))?.id).toBe(ids[3]!);
    expect((await repo.findKetuaAktifPada(tim[0]!, unit, pegawai[0]!, new Date("2024-06-01T00:00:00Z")))?.id).toBe(ids[3]!);
    expect(await repo.findKetuaAktifPada(tim[0]!, unit, pegawai[1]!, mulai)).toBeNull();
    expect(await repo.findKetuaAktifPada(tim[0]!, unit, pegawai[0]!, new Date("2026-01-01T00:00:00Z"))).toBeNull();
    expect(await repo.findKetuaAktifPada(tim[1]!, unit, pegawai[0]!, mulai)).toBeNull();
  });
});
