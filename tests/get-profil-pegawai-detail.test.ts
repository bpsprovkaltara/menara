/**
 * Use case GetProfilPegawaiDetail — profil + dua daftar penilaian (mutasi,
 * tugas belajar) + opsi label dari parameter poin per modul. Query fake.
 */
import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { GetProfilPegawaiDetail } from "../src/core/use-cases/mutasi/GetProfilPegawaiDetail";
import type { IMutasiPageQuery } from "../src/core/repositories/IMutasiPageQuery";

const PARAM_LABEL = [
  { modul: "MUTASI", kriteria: "Pasangan", label: "Sudah", poin: 5 },
  { modul: "MUTASI", kriteria: "Pasangan", label: "Belum", poin: 0 },
  { modul: "MUTASI", kriteria: "Orang Tua", label: "Hidup", poin: 3 },
  { modul: "TBIB", kriteria: "CA/CC", label: "CA", poin: 10 },
  { modul: "TBIB", kriteria: "CA/CC", label: "CC", poin: 12 },
  // Baris tanpa label tidak boleh ikut jadi opsi.
  { modul: "TBIB", kriteria: "IST Propinsi/Kabupaten", label: null, poin: 0 },
  // Modul/kriteria lain diabaikan.
  { modul: "TBIB", kriteria: "Pasangan", label: "Bukan opsi ini", poin: 1 },
];

function queryFake(pegawai: unknown): IMutasiPageQuery {
  return {
    findProfilPegawaiDetail: async () => pegawai,
    findPenilaianMutasiPaged: async () => ({ rows: [{ periode: "2026-H1" }], total: 1 }),
    findPenilaianTugasBelajarPaged: async () => ({ rows: [], total: 0 }),
    listParameterPoinLabels: async () => PARAM_LABEL,
  } as unknown as IMutasiPageQuery;
}

describe("GetProfilPegawaiDetail", () => {
  it("ok — profil dan penilaian diteruskan, opsi label difilter per modul", async () => {
    const hasil = await new GetProfilPegawaiDetail(
      queryFake({ id: "peg-1", namaLengkap: "Budi" }),
    ).execute({ pegawaiId: "peg-1", mutasiSkip: 0, mutasiTake: 10, tbSkip: 0, tbTake: 10 });
    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;
    assert.deepEqual(hasil.value.pegawai, { id: "peg-1", namaLengkap: "Budi" });
    assert.deepEqual(hasil.value.mutasi, { rows: [{ periode: "2026-H1" }], total: 1 });
    assert.equal(hasil.value.tugasBelajar.total, 0);
    assert.deepEqual(hasil.value.options, {
      pasangan: ["Sudah", "Belum"],
      orangTua: ["Hidup"],
      agenPerubahan: ["CA", "CC"],
      ist: [],
    });
  });

  it("ok — pegawai tidak ada tetap halaman sah (pegawai null)", async () => {
    const hasil = await new GetProfilPegawaiDetail(queryFake(null)).execute({
      pegawaiId: "hilang",
      mutasiSkip: 0,
      mutasiTake: 10,
      tbSkip: 0,
      tbTake: 10,
    });
    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;
    assert.equal(hasil.value.pegawai, null);
    // Penilaian dan opsi tetap dimuat — halaman daftar tetap berguna.
    assert.equal(hasil.value.options.pasangan.length, 2);
  });
});