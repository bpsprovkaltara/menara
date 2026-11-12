import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import type { IPakQuery } from "../src/core/repositories/IPakQuery";
import { DaftarKenaikanPangkat } from "../src/core/use-cases/pak/DaftarKenaikanPangkat";

describe("DaftarKenaikanPangkat canonical anchors", () => {
  it("keeps already-eligible employees and reads the Baik multiplier from master data", async () => {
    const date = new Date("2025-12-31T00:00:00.000Z");
    const query = {
      findPeriodeKpAktif: async () => [],
      findPredikatBaik: async () => ({ nama: "Baik", pengali: 1.5 }),
      loadDaftarKenaikan: async () => [
        {
          id: "pegawai-1",
          namaLengkap: "Pegawai Uji",
          nip: "111111111111111111",
          jabatan: "Statistisi Ahli Pertama",
          jenisJabatan: "FUNGSIONAL",
          jenjangJabatan: { nama: "Ahli Pertama", koefisienTahunan: 12 },
          golonganRef: { kode: "III/a", batasAtas: 150 },
          penetapanPak: [
            {
              id: "pp1",
              tanggalPak: date,
              periodeAkhir: date,
              basisAk: "ABSOLUT",
              sumberData: "MANUAL",
              sourceRow: null,
              bahanDinilai: null,
              nilaiPakLama: 60,
              nilaiAkIntegrasi: 0,
              nilaiAkKumulatif: 60,
              targetAkSnapshot: 50,
              koefisienTahunanSnapshot: 12,
              golonganKodeSnapshot: "III/a",
              jenjangNamaSnapshot: "Ahli Pertama",
              golongan: { kode: "III/a", batasAtas: 150 },
            },
          ],
          akBulanan: [],
        },
      ],
    } as unknown as IPakQuery;

    const result = await new DaftarKenaikanPangkat(query).execute(2026);

    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.baris.length, 1);
    assert.equal(result.value.baris[0].statusAk, "SUDAH_MEMENUHI");
    assert.equal(result.value.baris[0].bulanKenaikanPangkat, null);
    assert.equal(result.value.baris[0].totalAkTahun, 18);
  });
});
