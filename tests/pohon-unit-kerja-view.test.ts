/** Halaman Unit Kerja: hanya tampilan daftar, tanpa tab atau bagan. */
import { describe, expect, it, vi } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import { PohonUnitKerjaView } from "../src/app/(dashboard)/(kepegawaian)/unit-kerja/pohon-unit-kerja-view";
import type { PohonUnitKerjaResult } from "../src/core/use-cases/unit-kerja/PohonUnitKerja";

const hasil = (tahunTersedia: number[]): PohonUnitKerjaResult => ({
  tahun: 2026,
  tahunTersedia,
  pohon: [
    {
      id: "satker:s-1",
      kind: "SATKER",
      label: "BPS Fiktif",
      keterangan: null,
      jumlahPegawai: 1,
      kekuranganFormasi: 2,
      anak: [
        {
          id: "satker:s-1/pegawai:p-1",
          kind: "PEGAWAI",
          label: "Pegawai Sintetis",
          keterangan: "Statistisi Ahli Pertama",
          jumlahPegawai: 1,
          anak: [],
        },
      ],
    },
  ],
  satkerMeta: {},
  ringkasan: { totalSatker: 1, totalFormasi: 1, totalPegawai: 1, totalLuarFormasi: 0 },
  unitTanpaData: [],
});

const html = (h: PohonUnitKerjaResult) =>
  renderToStaticMarkup(createElement(PohonUnitKerjaView, { hasil: h }));

describe("PohonUnitKerjaView", () => {
  it("menampilkan daftar, pencarian, dan legenda tanpa tab atau bagan", () => {
    const out = html(hasil([2026]));
    for (const t of [
      "Daftar unit kerja",
      "BPS Fiktif",
      "Pegawai Sintetis",
      "2 kursi kosong",
      "Cari pegawai, formasi, atau satker",
      "Pita jabatan",
      "Luar formasi",
    ]) {
      expect(out).toContain(t);
    }
    expect(out).not.toContain('role="tab"');
    expect(out).not.toContain("Bagan");
    expect(out).not.toContain("Memuat bagan");
  });

  it("pemilih tahun hanya muncul bila tersedia lebih dari satu tahun", () => {
    expect(html(hasil([2026]))).not.toContain("Tahun ABK");
    expect(html(hasil([2025, 2026]))).toContain("Tahun ABK");
  });
});
