import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { PrismaKelayakanQuery } from "@/infrastructure/database/repositories/PrismaKelayakanQuery";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

describeRunIf(databaseUrlUji)("PrismaKelayakanQuery (DB uji)", () => {
  let prisma: PrismaClient;
  let repo: PrismaKelayakanQuery;
  const marker = randomUUID();
  const unitIds = [randomUUID(), randomUUID()];
  const ids = Array.from({ length: 4 }, () => randomUUID());
  const periode = `${marker}-2026`;
  const lama = `${marker}-2025`;

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    repo = new PrismaKelayakanQuery(prisma);
    for (const [i, id] of unitIds.entries()) {
      await prisma.unitKerja.create({ data: { id, code: `${marker}-${i}`, name: `Unit sintetis ${i}` } });
    }
    for (const [i, id] of ids.entries()) {
      await prisma.pegawai.create({ data: {
        id, unitKerjaId: unitIds[i === 3 ? 1 : 0]!, nip: id, email: `${id}@uji.test`,
        namaLengkap: ["C sintetis", "B sintetis", "A sintetis", "Luar sintetis"][i]!,
        jabatan: "Staf sintetis", jenisJabatan: "PELAKSANA", golongan: "III/a", tanggalMasuk: new Date("2020-01-01"),
      } });
      await prisma.penilaianMutasi.create({ data: { pegawaiId: id, periode, totalPoin: [10, 30, 30, 99][i]!, jenisMutasi: "Rotasi" } });
      await prisma.penilaianTugasBelajar.create({ data: { pegawaiId: id, periode, totalPoin: [10, 30, 30, 99][i]!, jenjangTujuan: "S2" } });
    }
    await prisma.penilaianMutasi.create({ data: { pegawaiId: ids[0]!, periode: lama, totalPoin: 999 } });
    await prisma.penilaianTugasBelajar.create({ data: { pegawaiId: ids[3]!, periode: `${marker}-2027`, totalPoin: 999 } });
  });

  afterAll(async () => {
    try {
      await prisma.penilaianMutasi.deleteMany({ where: { pegawaiId: { in: ids } } });
      await prisma.penilaianTugasBelajar.deleteMany({ where: { pegawaiId: { in: ids } } });
      await prisma.pegawai.deleteMany({ where: { id: { in: ids } } });
      await prisma.unitKerja.deleteMany({ where: { id: { in: unitIds } } });
    } finally { await prisma.$disconnect(); }
  });

  for (const modul of ["MUTASI", "TBIB"] as const) {
    it(`${modul}: periode, scope kosong, poin turun dan nama naik pada seri`, async () => {
      const rows = await repo.findRanking(modul, periode, [unitIds[0]!]);
      expect(rows.map((r) => r.pegawaiId)).toEqual([ids[2]!, ids[1]!, ids[0]!]);
      expect(rows[0]).toEqual({ pegawaiId: ids[2]!, namaLengkap: "A sintetis", nip: ids[2]!, jabatan: "Staf sintetis", unitKerjaNama: "Unit sintetis 0", totalPoin: 30, keterangan: modul === "MUTASI" ? "Rotasi" : "S2" });
      expect(await repo.findRanking(modul, periode, [])).toEqual([]);
      expect(await repo.findRanking(modul, `${marker}-kosong`)).toEqual([]);
      expect((await repo.findRanking(modul, periode)).map((r) => r.pegawaiId)).toEqual([ids[3]!, ids[2]!, ids[1]!, ids[0]!]);
      expect((await repo.findRanking(modul, periode, [unitIds[1]!])).map((r) => r.pegawaiId)).toEqual([ids[3]!]);
    });
  }

  it("periode gabungan unik, menurun, dan tidak melampaui scope", async () => {
    expect(await repo.listPeriodePenilaian([unitIds[0]!])).toEqual([periode, lama]);
    expect(await repo.listPeriodePenilaian([])).toEqual([]);
    expect((await repo.listPeriodePenilaian()).filter((p) => p.startsWith(marker))).toEqual([`${marker}-2027`, periode, lama]);
  });
});
