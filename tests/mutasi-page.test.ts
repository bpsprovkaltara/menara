/**
 * Halaman /mutasi (Server Component): guard peran, keadaan kosong, peringkat,
 * pemilihan modul/periode dari query. Resolver di-mock; render lewat SSR.
 */

import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { renderPage, searchParamsOf } from "./helpers/render-page";

const mocks = hoisted(() => ({
  requirePageRole: vi.fn(),
  listPeriode: vi.fn(),
  ranking: vi.fn(),
  rekomendasi: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => ({ requirePageRole: mocks.requirePageRole }));
vi.mock("@/application/composition/kelayakan", () => ({
  resolveListPeriodePenilaianUseCase: () => ({ execute: mocks.listPeriode }),
  resolveRankingKelayakanUseCase: () => ({ execute: mocks.ranking }),
}));
vi.mock("@/application/composition/rekomendasi", () => ({
  resolveListRekomendasiKepalaUseCase: () => ({ execute: mocks.rekomendasi }),
}));
// Komponen klien yang memakai server action/ECharts: tidak relevan untuk isi halaman.
vi.mock("../src/app/(dashboard)/mutasi/bulk-rescore-buttons", () => ({
  BulkRescoreButtons: ({ periode, modul }: { periode: string; modul: string }) =>
    `[rescore:${periode}:${modul}]`,
}));
vi.mock("../src/app/(dashboard)/mutasi/top-skor-chart", () => ({
  TopSkorChart: () => "[chart]",
}));
vi.mock("../src/app/(dashboard)/mutasi/sebaran-skor-chart", () => ({
  SebaranSkorChart: () => "[sebaran]",
}));

import MutasiPage from "../src/app/(dashboard)/mutasi/page";

const baris = (rank: number, nama: string, totalPoin: number) => ({
  rank,
  pegawaiId: `pg-${rank}`,
  namaLengkap: nama,
  jabatan: "Statistisi Ahli Pertama",
  unitKerja: "BPS Provinsi",
  keterangan: null,
  totalPoin,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePageRole.mockResolvedValue({ user: { id: "u-1", role: "ADMIN" } });
  mocks.listPeriode.mockResolvedValue({ ok: true, value: ["2026-S1", "2025-S2"] });
  mocks.ranking.mockResolvedValue({
    ok: true,
    value: { baris: [baris(1, "Sari Dewi", 90), baris(2, "Budi Santoso", 70)] },
  });
  mocks.rekomendasi.mockResolvedValue({
    ok: true,
    value: [{ pegawaiId: "pg-1", status: { status: "BERLAKU" } }],
  });
});

describe("MutasiPage", () => {
  it("memanggil guard dengan peran baca HR sebelum mengambil data", async () => {
    await renderPage(MutasiPage, { searchParams: searchParamsOf() });
    expect(mocks.requirePageRole).toHaveBeenCalledTimes(1);
    const roles = mocks.requirePageRole.mock.calls[0][0] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN"]));
    expect(roles).not.toContain("PEGAWAI");
  });

  it("guard yang menolak (redirect) menghentikan halaman sebelum use case jalan", async () => {
    mocks.requirePageRole.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(renderPage(MutasiPage, { searchParams: searchParamsOf() })).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    expect(mocks.listPeriode).not.toHaveBeenCalled();
  });

  it("tanpa periode penilaian → empty state dengan tautan isi profil, tanpa query peringkat", async () => {
    mocks.listPeriode.mockResolvedValue({ ok: true, value: [] });
    const html = await renderPage(MutasiPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Belum ada penilaian kelayakan");
    expect(html).toContain('href="/mutasi/pegawai"');
    expect(mocks.ranking).not.toHaveBeenCalled();
  });

  it("default: periode pertama + modul mutasi, nama peringkat tampil, rekomendasi berlaku ditandai", async () => {
    const html = await renderPage(MutasiPage, { searchParams: searchParamsOf() });
    expect(mocks.ranking).toHaveBeenCalledWith("MUTASI", "2026-S1");
    expect(html).toContain("Peringkat Kelayakan Mutasi — 2026-S1");
    expect(html).toContain("Sari Dewi");
    expect(html).toContain("Budi Santoso");
    expect(html).toContain("Direkomendasikan");
    expect(html).toContain("[chart]"); // ≥2 baris → grafik tampil
  });

  it("modul tugas-belajar dan periode valid dari query dipakai", async () => {
    const html = await renderPage(MutasiPage, {
      searchParams: searchParamsOf({ modul: "tugas-belajar", periode: "2025-S2" }),
    });
    expect(mocks.ranking).toHaveBeenCalledWith("TBIB", "2025-S2");
    expect(html).toContain("Peringkat Kelayakan Tugas Belajar — 2025-S2");
  });

  it("periode tak dikenal dan modul sembarang jatuh ke default (tidak menembus ke use case)", async () => {
    await renderPage(MutasiPage, {
      searchParams: searchParamsOf({ periode: "'; DROP TABLE", modul: "lain" }),
    });
    expect(mocks.ranking).toHaveBeenCalledWith("MUTASI", "2026-S1");
  });

  it("peringkat kosong → pesan kosong dan tanpa grafik; rata-rata 0", async () => {
    mocks.ranking.mockResolvedValue({ ok: true, value: { baris: [] } });
    mocks.rekomendasi.mockResolvedValue({ ok: true, value: [] });
    const html = await renderPage(MutasiPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Belum ada penilaian untuk periode ini");
    expect(html).not.toContain("[chart]");
  });

  it("rekomendasi non-BERLAKU tidak ditandai", async () => {
    mocks.rekomendasi.mockResolvedValue({
      ok: true,
      value: [{ pegawaiId: "pg-1", status: { status: "DICABUT" } }],
    });
    const html = await renderPage(MutasiPage, { searchParams: searchParamsOf() });
    expect(html).not.toContain("Direkomendasikan");
  });

  it("error domain dari use case dilempar (dipetakan error boundary), bukan ditelan", async () => {
    mocks.listPeriode.mockResolvedValue({ ok: false, error: new Error("gagal baca periode") });
    await expect(renderPage(MutasiPage, { searchParams: searchParamsOf() })).rejects.toThrow(
      "gagal baca periode",
    );
  });
});
