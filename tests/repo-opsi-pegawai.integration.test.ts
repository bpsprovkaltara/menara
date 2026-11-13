import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";
import { PrismaOpsiPegawaiQuery } from "@/infrastructure/database/repositories/PrismaOpsiPegawaiQuery";

describeRunIf(databaseUrlUji)("PrismaOpsiPegawaiQuery (DB uji)", () => {
  let prisma: PrismaClient;
  let repo: PrismaOpsiPegawaiQuery;
  const marker = `OpsiD-${randomUUID()}`;
  const unitIds: string[] = Array.from({ length: 4 }, () => randomUUID());
  const pegawaiIds: string[] = Array.from({ length: 4 }, () => randomUUID());
  const jenjangIds: string[] = [randomUUID(), randomUUID()];
  const golonganIds: string[] = [randomUUID(), randomUUID(), randomUUID()];
  beforeAll(async () => {
    prisma = bukaPrismaUji(); repo = new PrismaOpsiPegawaiQuery(prisma);
    await prisma.unitKerja.createMany({ data: unitIds.map((id, i) => ({ id, code: `${marker}-${i}`, name: `${marker}-${3-i}`, kodeBps: i === 2 ? null : `${marker}-${i}`, deletedAt: i === 3 ? new Date() : null })) });
    await prisma.pegawai.createMany({ data: pegawaiIds.map((id, i) => ({ id, unitKerjaId: unitIds[0], nip: `${marker}-${i}`, email: `${id}@test.example`, namaLengkap: `${marker}-${3-i}`, jabatan: "Staf sintetis", jenisJabatan: "PELAKSANA" as const, golongan: "III/a", tanggalMasuk: new Date("2020-01-01"), status: i === 2 ? "PENSIUN" as const : "AKTIF" as const, deletedAt: i === 3 ? new Date() : null })) });
    await prisma.jenjangJabatan.createMany({ data: jenjangIds.map((id, i) => ({ id, nama: `${marker}-${1-i}`, kategori: "KEAHLIAN" as const, koefisienTahunan: 25 })) });
    await prisma.golongan.createMany({ data: golonganIds.map((id, i) => ({ id, kode: `${marker}-${i}`, jenis: i === 2 ? "PPPK" as const : "PNS" as const, batasAtas: 200-i*50 })) });
  });
  afterAll(async () => {
    await prisma.pegawai.deleteMany({ where: { id: { in: pegawaiIds } } });
    await prisma.unitKerja.deleteMany({ where: { id: { in: unitIds } } });
    await prisma.jenjangJabatan.deleteMany({ where: { id: { in: jenjangIds } } });
    await prisma.golongan.deleteMany({ where: { id: { in: golonganIds } } });
    await prisma.$disconnect();
  });

  it("satker hanya belum terhapus dan berkode BPS, urut kode bukan nama", async () => {
    expect((await repo.findSatker()).filter((r) => unitIds.includes(r.id))).toEqual([
      { id: unitIds[0], nama: `${marker}-3` }, { id: unitIds[1], nama: `${marker}-2` },
    ]);
  });
  it("lookup ID eksplisit tetap mengembalikan unit terhapus/tanpa kode dan menangani kosong", async () => {
    expect(await repo.findSatkerByIds([])).toEqual([]);
    expect((await repo.findSatkerByIds([unitIds[2], unitIds[3], randomUUID()])).map((r) => r.id).sort()).toEqual([unitIds[2], unitIds[3]].sort());
  });
  it("jenjang urut nama dan golongan hanya PNS urut ambang atas", async () => {
    expect((await repo.findJenjang()).filter((r) => jenjangIds.includes(r.id))).toEqual([
      { id: jenjangIds[1], nama: `${marker}-0` }, { id: jenjangIds[0], nama: `${marker}-1` },
    ]);
    expect((await repo.findGolongan()).filter((r) => golonganIds.includes(r.id))).toEqual([
      { id: golonganIds[1], kode: `${marker}-1` }, { id: golonganIds[0], kode: `${marker}-0` },
    ]);
  });
  it("pegawai aktif tidak terhapus urut nama, pengecualian ID dan proyeksi minimal berlaku", async () => {
    expect((await repo.findPegawaiAktif()).filter((r) => pegawaiIds.includes(r.id))).toEqual([
      { id: pegawaiIds[1], nama: `${marker}-2`, unitKerjaId: unitIds[0] },
      { id: pegawaiIds[0], nama: `${marker}-3`, unitKerjaId: unitIds[0] },
    ]);
    expect((await repo.findPegawaiAktif(pegawaiIds[1])).filter((r) => pegawaiIds.includes(r.id)).map((r) => r.id)).toEqual([pegawaiIds[0]]);
  });
});
