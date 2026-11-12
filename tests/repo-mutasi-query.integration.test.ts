import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { PrismaMutasiQuery } from "@/infrastructure/database/repositories/PrismaMutasiQuery";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

describeRunIf(databaseUrlUji)("PrismaMutasiQuery (DB uji)", () => {
  let prisma: PrismaClient;
  let repo: PrismaMutasiQuery;
  const marker = randomUUID();
  const unitId = randomUUID();
  const ids: string[] = Array.from({ length: 3 }, () => randomUUID());
  const tmt = new Date("2018-02-01");

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    repo = new PrismaMutasiQuery(prisma);
    await prisma.unitKerja.create({ data: { id: unitId, code: marker, name: "Unit sintetis" } });
    for (const [i, id] of ids.entries()) {
      await prisma.pegawai.create({ data: {
        id, unitKerjaId: unitId, nip: id, email: `${id}@uji.test`, namaLengkap: "Pegawai sintetis", jabatan: "Staf",
        jenisJabatan: "PELAKSANA", golongan: "III/a", tanggalMasuk: tmt,
        tmtCpns: i === 0 ? tmt : null, deletedAt: i === 2 ? tmt : null,
      } });
    }
    await prisma.profilPengembangan.create({ data: { pegawaiId: ids[0]!, statusPasangan: "Pisah", statusOrangTua: "Ada" } });
    await prisma.parameterPoin.createMany({ data: [
      { modul: "MUTASI", kriteria: marker, label: "Pisah", poin: 7.5 },
      { modul: "MUTASI", kriteria: marker, nilaiMin: 1, nilaiMax: 5, poin: 3 },
      { modul: "TBIB", kriteria: marker, poin: 999 },
    ] });
  });

  afterAll(async () => {
    try {
      await prisma.parameterPoin.deleteMany({ where: { kriteria: marker } });
      await prisma.profilPengembangan.deleteMany({ where: { pegawaiId: { in: ids } } });
      await prisma.pegawai.deleteMany({ where: { id: { in: ids } } });
      await prisma.unitKerja.deleteMany({ where: { id: unitId } });
    } finally { await prisma.$disconnect(); }
  });

  it("profil dan tanggal dipetakan, profil kosong menjadi null", async () => {
    expect(await repo.findPegawaiUntukSkoring(ids[0]!)).toEqual({ tmtCpns: tmt, statusPasangan: "Pisah", statusOrangTua: "Ada" });
    expect(await repo.findPegawaiUntukSkoring(ids[1]!)).toEqual({ tmtCpns: null, statusPasangan: null, statusOrangTua: null });
    expect(await repo.findPegawaiUntukSkoring(ids[2]!)).toBeNull();
    expect(await repo.findPegawaiUntukSkoring(randomUUID())).toBeNull();
  });

  it("parameter hanya modul mutasi dengan nilai rentang dan label asli", async () => {
    const rows = (await repo.findParameterPoinMutasi()).filter((r) => r.kriteria === marker);
    expect(rows).toHaveLength(2);
    expect(rows).toEqual(expect.arrayContaining([
      { kriteria: marker, label: "Pisah", nilaiMin: null, nilaiMax: null, poin: 7.5 },
      { kriteria: marker, label: null, nilaiMin: 1, nilaiMax: 5, poin: 3 },
    ]));
  });

  it("id hasil hanya menyertakan pegawai yang belum dihapus", async () => {
    expect((await repo.findPegawaiAktifIds()).filter((id) => ids.includes(id)).sort()).toEqual(ids.slice(0, 2).sort());
  });
});
