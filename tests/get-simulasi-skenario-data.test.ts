import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { GetSimulasiSkenarioData } from "../src/core/use-cases/pak/GetSimulasiSkenarioData";
import type { IPakQuery } from "../src/core/repositories/IPakQuery";
import type { ISkenarioProyeksiRepository } from "../src/core/repositories/ISkenarioProyeksiRepository";
import { unwrap } from "../src/interface-adapters/http/unwrap";

function fakePak(ak: Record<number, Array<{ bulan: number; akFinal: number }>>) {
  return {
    findPegawaiHeader: async () => ({
      id: "p1",
      namaLengkap: "Budi",
      nip: "123",
      jabatan: "Staf",
      jenisJabatan: "PEMULA" as never,
      unitKerja: { name: "BPS" },
      jenjangJabatan: { nama: "Statistisi Pelaksana" },
      golonganRef: { kode: "III/a" },
    }),
    findPegawaiAnchor: async () => null,
    findPenetapanTerbaru: async () => null,
    listPredikatOptions: async () => [
      { id: "d1", nama: "Baik", pengali: 1 },
    ],
    findAkBulananTahun: async (_pegawaiId: string, tahun: number) =>
      ak[tahun] ?? [],
    findPeriodeKpAktif: async () => [],
  } as unknown as IPakQuery;
}

const fakeSkenarioRepo = {
  findByPegawai: async () => [],
} as unknown as ISkenarioProyeksiRepository;

describe("GetSimulasiSkenarioData", () => {
  it("AK bulanan 3 tahun ditandai tahunnya, urut tahun lalu bulan", async () => {
    const data = unwrap(
      await new GetSimulasiSkenarioData(
        fakePak({
          2024: [{ bulan: 1, akFinal: 2 }],
          2026: [
            { bulan: 2, akFinal: 5 },
            { bulan: 1, akFinal: 4 },
          ],
        }),
        fakeSkenarioRepo
      ).execute({ pegawaiId: "p1", tahunMulai: 2024 })
    );

    assert.deepEqual(data.akBulanan, [
      { tahun: 2024, bulan: 1, akFinal: 2 },
      { tahun: 2026, bulan: 2, akFinal: 5 },
      { tahun: 2026, bulan: 1, akFinal: 4 },
    ]);
    assert.equal(data.header?.namaLengkap, "Budi");
    assert.equal(data.predikat[0].pengali, 1);
  });

  it("header null (pegawai tidak ada) tetap dikembalikan apa adanya — halaman memutuskan 404", async () => {
    const query = {
      ...fakePak({}),
      findPegawaiHeader: async () => null,
    } as unknown as IPakQuery;
    const data = unwrap(
      await new GetSimulasiSkenarioData(query, fakeSkenarioRepo).execute({
        pegawaiId: "p1",
        tahunMulai: 2024,
      })
    );
    assert.equal(data.header, null);
    assert.deepEqual(data.akBulanan, []);
  });
});
