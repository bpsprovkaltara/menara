import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";
import { PrismaKesehatanDataPegawaiQuery } from "@/infrastructure/database/repositories/PrismaKesehatanDataPegawaiQuery";

describeRunIf(databaseUrlUji)("PrismaKesehatanDataPegawaiQuery (DB uji)", () => {
  let prisma: PrismaClient;
  let repo: PrismaKesehatanDataPegawaiQuery;
  const marker = `SehatD-${randomUUID()}`;
  const unitIds = [randomUUID(), randomUUID()];
  const ids: string[] = Array.from({ length: 5 }, () => randomUUID());
  const jenjangId = randomUUID();
  const golonganId = randomUUID();
  const userId = randomUUID();
  const profilId = randomUUID();
  const terhapus = new Date("2023-01-01");
  beforeAll(async () => {
    prisma = bukaPrismaUji(); repo = new PrismaKesehatanDataPegawaiQuery(prisma);
    await prisma.unitKerja.createMany({ data: unitIds.map((id, i) => ({ id, code: `${marker}-${i}`, name: `${marker} Unit ${i}` })) });
    await prisma.jenjangJabatan.create({ data: { id: jenjangId, nama: marker, kategori: "KEAHLIAN", koefisienTahunan: 25 } });
    await prisma.golongan.create({ data: { id: golonganId, kode: marker, jenis: "PNS", batasAtas: 100 } });
    await prisma.pegawai.createMany({ data: ids.map((id, i) => ({ id, unitKerjaId: unitIds[i === 4 ? 1 : 0], namaLengkap: `Nama-${marker}-${4-i}`, nip: `nip-${marker}-${i}`, email: `${id}@test.example`, jabatan: `Jabatan-${marker}-${i}`, jenisJabatan: "FUNGSIONAL" as const, golongan: "III/a", tanggalMasuk: new Date("2020-01-01"), status: i === 2 ? "PENSIUN" as const : "AKTIF" as const, deletedAt: i === 3 ? terhapus : null, jenjangJabatanId: i === 0 ? jenjangId : null, golonganId: i === 0 ? golonganId : null })) });
    await prisma.user.create({ data: { id: userId, pegawaiId: ids[0], email: `${userId}@test.example`, name: marker, password: "hash-sintetis", isActive: false, deletedAt: terhapus } });
    await prisma.profilPengembangan.create({ data: { id: profilId, pegawaiId: ids[0] } });
    await prisma.akBulanan.createMany({ data: [2024, 2024, 2023].map((tahun, i) => ({ pegawaiId: ids[0], tahun, bulan: i+1, akFinal: 1, sumberAk: "MANUAL" as const })) });
    await prisma.penetapanPak.create({ data: { pegawaiId: ids[0], tanggalPak: new Date("2023-01-01"), periodeAkhir: new Date("2022-12-31"), nilaiAkKumulatif: 25, nilaiPakLama: 25, pegawaiNipSnapshot: `nip-${marker}-0`, pegawaiNamaSnapshot: marker, golonganKodeSnapshot: "III/a" } });
  });
  afterAll(async () => {
    const where = { pegawaiId: { in: ids } };
    await prisma.akBulanan.deleteMany({ where });
    await prisma.penetapanPak.deleteMany({ where });
    await prisma.profilPengembangan.deleteMany({ where });
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.pegawai.deleteMany({ where: { id: { in: ids } } });
    await prisma.unitKerja.deleteMany({ where: { id: { in: unitIds } } });
    await prisma.jenjangJabatan.deleteMany({ where: { id: jenjangId } });
    await prisma.golongan.deleteMany({ where: { id: golonganId } });
    await prisma.$disconnect();
  });

  it("menyaring aktif/belum terhapus dan satker, urut nama lintas satker", async () => {
    const rows = await repo.findHealthRows({ tahun: 2024, search: marker.toLowerCase() });
    expect(rows.map((r) => r.id)).toEqual([ids[4], ids[1], ids[0]]);
    expect((await repo.findHealthRows({ tahun: 2024, satkerId: unitIds[0] })).map((r) => r.id)).toEqual([ids[1], ids[0]]);
    expect((await repo.findHealthRows({ tahun: 2024 })).filter((r) => ids.includes(r.id)).map((r) => r.id)).toEqual([ids[4], ids[1], ids[0]]);
  });
  it("pencarian case-insensitive mencakup nama, NIP dan jabatan serta digabung dengan satker", async () => {
    for (const search of [`NAMA-${marker}-4`, `NIP-${marker}-0`, `JABATAN-${marker}-0`]) {
      expect((await repo.findHealthRows({ tahun: 2024, search: search.toLowerCase() })).map((r) => r.id)).toEqual([ids[0]]);
    }
    expect(await repo.findHealthRows({ tahun: 2024, satkerId: unitIds[1], search: `nip-${marker}-0` })).toEqual([]);
  });
  it("include relasi nullable dan akun terhapus/nonaktif serta hitungan AK dibatasi tahun, PAK tidak", async () => {
    const rows = await repo.findHealthRows({ tahun: 2024, satkerId: unitIds[0] });
    expect(rows[1]).toMatchObject({ id: ids[0], unitKerja: { name: `${marker} Unit 0` }, jenjangJabatan: { nama: marker }, golonganRef: { kode: marker }, profilPengembangan: { id: profilId }, userAkun: { id: userId, isActive: false, deletedAt: terhapus }, _count: { akBulanan: 2, penetapanPak: 1 } });
    expect(rows[0]).toMatchObject({ id: ids[1], jenjangJabatan: null, golonganRef: null, profilPengembangan: null, userAkun: null, _count: { akBulanan: 0, penetapanPak: 0 } });
    const lain = await repo.findHealthRows({ tahun: 2023, search: `nip-${marker}-0` });
    expect(lain[0]._count).toEqual({ akBulanan: 1, penetapanPak: 1 });
    const kosong = await repo.findHealthRows({ tahun: 2025, search: `nip-${marker}-0` });
    expect(kosong[0]._count).toEqual({ akBulanan: 0, penetapanPak: 1 });
  });
});
