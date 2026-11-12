/**
 * HitungProyeksiPAK — kode `missingData` terstruktur (pengganti pencocokan
 * substring pada `keterangan`). Fake IPakQuery, tanpa DB.
 */
import assert from "node:assert/strict";
import { describe, it } from "bun:test";

import { HitungProyeksiPAK } from "../src/core/use-cases/pak/HitungProyeksiPAK";
import type { IPakQuery } from "../src/core/repositories/IPakQuery";

const pegawaiLengkap = {
  id: "p1",
  namaLengkap: "Pegawai Uji",
  nip: "197001012000121001",
  jenjangJabatan: { nama: "Ahli Muda", koefisienTahunan: 12 },
  golonganRef: { kode: "III/c", batasAtas: 200 },
};
const pegawaiKosong = {
  ...pegawaiLengkap,
  jenjangJabatan: null,
  golonganRef: null,
};
const penetapan = {
  id: "pp1",
  tanggalPak: new Date("2024-01-15"),
  periodeAkhir: new Date("2023-12-31"),
  golongan: { kode: "III/c", batasAtas: 200 },
  nilaiPakLama: 100,
  nilaiAkIntegrasi: 5,
  nilaiAkKumulatif: null,
  targetAkSnapshot: null,
  koefisienTahunanSnapshot: null,
  golonganKodeSnapshot: null,
  jenjangNamaSnapshot: null,
};

function makeUseCase(o: {
  pegawai: unknown;
  penetapan: unknown;
  predikat?: unknown;
  akBulanan?: unknown[];
  predikatBaik?: unknown;
}) {
  const query = {
    findPegawaiAnchor: async () => o.pegawai,
    findPenetapanAnchorTerbaru: async () => o.penetapan,
    findPeriodeKpAktif: async () => [],
    findPredikatById: async () => o.predikat ?? null,
    findAkBulananTahun: async () => o.akBulanan ?? [],
    findPredikatBaik: async () => o.predikatBaik ?? null,
  } as unknown as IPakQuery;
  return new HitungProyeksiPAK(query);
}

describe("HitungProyeksiPAK.missingData — mode 1 (asumsi predikat)", () => {
  it("semua anchor hilang → empat kode, sejajar dengan keterangan", async () => {
    const r = await makeUseCase({ pegawai: pegawaiKosong, penetapan: null }).execute(
      "p1",
      2026,
      "pr-tidak-ada"
    );
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.equal(r.value.lengkap, false);
    assert.deepEqual(r.value.missingData, [
      "JENJANG_JABATAN",
      "PENETAPAN_PAK",
      "PREDIKAT_ASUMSI",
      "TARGET_AK",
    ]);
    assert.equal(r.value.missingData.length, r.value.keterangan.length);
  });

  it("hanya predikat asumsi tidak ditemukan → [PREDIKAT_ASUMSI]", async () => {
    const r = await makeUseCase({ pegawai: pegawaiLengkap, penetapan }).execute(
      "p1",
      2026,
      "pr-tidak-ada"
    );
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.deepEqual(r.value.missingData, ["PREDIKAT_ASUMSI"]);
  });

  it("data lengkap → lengkap true dan missingData kosong", async () => {
    const r = await makeUseCase({
      pegawai: pegawaiLengkap,
      penetapan,
      predikat: { nama: "Baik", pengali: 1 },
    }).execute("p1", 2026, "pr1");
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.equal(r.value.lengkap, true);
    assert.deepEqual(r.value.missingData, []);
    assert.deepEqual(r.value.keterangan, []);
  });
});

describe("HitungProyeksiPAK.missingData — mode 2 (capaian aktual)", () => {
  it("anchor, AK bulanan, dan predikat Baik hilang → kode sejajar keterangan", async () => {
    const r = await makeUseCase({ pegawai: pegawaiKosong, penetapan: null }).execute(
      "p1",
      2026
    );
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.equal(r.value.lengkap, false);
    for (const kode of [
      "PENETAPAN_PAK",
      "KOEFISIEN_TAHUNAN",
      "TARGET_AK",
      "AK_BULANAN",
      "PREDIKAT_BAIK",
    ] as const) {
      assert.ok(r.value.missingData.includes(kode), `harus memuat ${kode}`);
    }
    assert.equal(r.value.missingData.length, r.value.keterangan.length);
  });

  it("AK bulanan kosong saja tidak memblokir: proyeksi penuh, missingData kosong (sama dengan perilaku sebelum refactor)", async () => {
    const r = await makeUseCase({
      pegawai: pegawaiLengkap,
      penetapan,
      predikatBaik: { nama: "Baik", pengali: 1 },
      akBulanan: [],
    }).execute("p1", 2026);
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.equal(r.value.lengkap, true);
    assert.deepEqual(r.value.missingData, []);
    assert.equal(r.value.forecastMonths, 12);
  });
});
