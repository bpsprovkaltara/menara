/**
 * Halaman /kenaikan-pangkat (indeks), /usulan, /periode (grup A): guard peran
 * HR, parsing tahun/status/page, ringkasan + panel grafik bertab, badge
 * status, empty state, pagination membawa filter. Resolver di-mock; SSR.
 */

import { createElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { renderPage, searchParamsOf } from "./helpers/render-page";

const mocks = hoisted(() => ({
  requirePageRole: vi.fn(),
  daftar: vi.fn(),
  ringkasan: vi.fn(),
  usulanPageData: vi.fn(),
  listPeriode: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => ({ requirePageRole: mocks.requirePageRole }));
vi.mock("@/application/composition/pak", () => ({
  resolveDaftarKenaikanPangkatUseCase: () => ({ execute: mocks.daftar }),
  resolveRingkasanKenaikanPangkatUseCase: () => ({ execute: mocks.ringkasan }),
}));
vi.mock("@/application/composition/usulan-kp", () => ({
  resolveGetUsulanPageDataUseCase: () => ({ execute: mocks.usulanPageData }),
}));
vi.mock("@/application/composition/periode-kp", () => ({
  resolveListPeriodeKenaikanPangkatUseCase: () => ({ execute: mocks.listPeriode }),
}));
// Komponen klien (dialog impor, grafik ECharts, aksi usulan/periode): di-stub.
vi.mock("@/presentation/components/import/workbook-import-dialog", () => ({
  WorkbookImportDialog: () => "[impor]",
}));
vi.mock("@/presentation/components/app/insight-band", () => ({
  InsightBand: (p: {
    kicker: string;
    value: number;
    headline: string;
    chips: Array<{ label: string; value: number }>;
  }) =>
    `[band]${p.kicker}|${p.value}|${p.headline}|${p.chips.map((c) => `${c.label}=${c.value}`).join(";")}`,
}));
// Panel grafik bertab hanya merender tab aktif; di test semua tab dirender
// supaya isi tiap tab (tahapan, distribusi, jenjang) tetap bisa diperiksa.
vi.mock("@/presentation/components/app/panel-grafik", () => ({
  PanelGrafik: (p: { judul: string; tab: Array<{ id: string; label: string; isi: ReactNode }> }) =>
    createElement(
      "div",
      null,
      `[panel]${p.judul}|${p.tab.map((t) => t.label).join(";")}`,
      ...p.tab.map((t) => createElement("section", { key: t.id }, t.isi)),
    ),
}));
vi.mock("@/presentation/components/app/term-abbr", () => ({
  TermAbbr: ({ term }: { term: string }) => `[abbr:${term}]`,
}));
vi.mock("@/presentation/components/ui/badge-tooltip", () => {
  return {
    BadgeTooltip: (p: { children: ReactNode; content: string }) =>
      createElement("span", { title: p.content }, p.children),
  };
});
vi.mock("../src/app/(dashboard)/kenaikan-pangkat/distribusi-bulan-chart", () => ({
  DistribusiBulanChart: () => "[chart]",
}));
vi.mock("../src/app/(dashboard)/kenaikan-pangkat/usulan/usulan-actions", () => ({
  EditUsulanSheet: () => "[edit-usulan]",
  UbahStatusDialog: (p: { transitions: Array<{ value: string }> }) =>
    `[ubah:${p.transitions.map((t) => t.value).join("|")}]`,
  DeleteUsulanButton: (p: { id: string }) => `[hapus:${p.id}]`,
}));
// Filter bar usulan memakai router klien; di-stub, opsi status & ringkasan tetap dirender.
vi.mock("../src/app/(dashboard)/kenaikan-pangkat/usulan/filter-bar", () => ({
  UsulanFilterBar: (p: { statusOptions: Array<{ value: string; label: string }>; summary?: string }) =>
    `[filter-status:${p.statusOptions.map((o) => `${o.value}=${o.label}`).join("|")}] ${p.summary ?? ""}`,
}));
vi.mock("../src/app/(dashboard)/kenaikan-pangkat/periode/periode-actions", () => ({
  TambahPeriodeSheet: () => "[tambah-periode]",
  EditPeriodeSheet: (p: { tanggalEfektif: string; aktif: boolean }) =>
    `[edit-periode:${p.tanggalEfektif}:${p.aktif ? "aktif" : "nonaktif"}]`,
  DeletePeriodeButton: (p: { id: string }) => `[hapus-periode:${p.id}]`,
}));

import PakPage from "../src/app/(dashboard)/kenaikan-pangkat/page";
import UsulanPage from "../src/app/(dashboard)/kenaikan-pangkat/usulan/page";
import PeriodePage from "../src/app/(dashboard)/kenaikan-pangkat/periode/page";

const okv = <T>(value: T) => ({ ok: true as const, value });
const TAHUN = new Date().getFullYear();

const ringkasan = {
  tahun: TAHUN,
  totalJf: 30,
  memenuhiAk: 7,
  layak3Bulan: 2,
  layak6Bulan: 1,
  perluDokumen: 4,
  perluUjiKompetensi: 5,
  siapUsul: 6,
  sudahDiusulkan: 8,
  dataTidakLengkap: 9,
  memenuhiAkIds: ["pg-1"],
  layak3BulanIds: [],
  layak6BulanIds: [],
  perluDokumenIds: ["pg-1"],
  siapUsulIds: ["pg-1"],
  sudahDiusulkanIds: ["pg-1"],
};

const barisKp = (over: Record<string, unknown> = {}) => ({
  pegawaiId: "pg-1",
  namaLengkap: "Sari Dewi",
  nip: "197001012000032001",
  jenjangNama: "Ahli Pertama",
  golonganKode: "III/b",
  nilaiPakAwal: 12.5,
  totalAkTahun: 3.4567,
  batasAtas: 25,
  pakAkhirTahun: 18.1,
  bulanKenaikanPangkat: 3,
  statusAk: "DIPROYEKSIKAN",
  periodeUsulanTerdekat: {
    id: "pr-1",
    nama: "Periode April",
    tahun: TAHUN + 1,
    bulan: 4,
    tanggalEfektif: new Date(`${TAHUN + 1}-04-01T00:00:00Z`),
  },
  ...over,
});

const usulan = (over: Record<string, unknown> = {}) => ({
  id: "u-1",
  periodeId: "pr-1",
  golonganAwalId: "g-1",
  golonganTujuanId: "g-2",
  akSaatUsul: 150,
  statusAk: true,
  statusDokumen: "BELUM_LENGKAP",
  statusUjiKompetensi: "PERLU",
  statusUsulan: "SIAP_USUL",
  catatanVerifikator: "Lengkapi SKP",
  createdAt: new Date("2026-02-06T00:00:00Z"),
  pegawai: { namaLengkap: "Sari Dewi", nip: "197001012000032001" },
  golonganAwal: { kode: "III/b" },
  golonganTujuan: { kode: "III/c" },
  periode: { nama: "Periode April" },
  allowedTransitions: ["DIUSULKAN"],
  ...over,
});

const periode = (over: Record<string, unknown> = {}) => ({
  id: "pr-1",
  tahun: 2027,
  nama: "Periode April",
  tanggalEfektif: new Date("2027-04-01T00:00:00Z"),
  aktif: true,
  catatan: "Persetujuan BKN",
  createdBy: null,
  createdAt: new Date("2026-01-01T00:00:00Z"),
  updatedAt: new Date("2026-01-01T00:00:00Z"),
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePageRole.mockResolvedValue({ user: { id: "u-1", role: "ADMIN" } });
  mocks.daftar.mockResolvedValue(
    okv({
      tahun: TAHUN,
      baris: [barisKp(), barisKp({ pegawaiId: "pg-2", namaLengkap: "Budi Santoso", statusAk: "SUDAH_MEMENUHI", bulanKenaikanPangkat: null, periodeUsulanTerdekat: null })],
      totalDiproyeksikan: 2,
      totalDataTidakLengkap: 1,
    }),
  );
  mocks.ringkasan.mockResolvedValue(okv(ringkasan));
  mocks.usulanPageData.mockResolvedValue(
    okv({
      rows: [usulan(), usulan({ id: "u-2", statusAk: false, statusDokumen: "LENGKAP", statusUjiKompetensi: "LULUS", statusUsulan: "DRAFT", golonganAwal: null, periode: null, catatanVerifikator: null, allowedTransitions: [] })],
      total: 2,
      countByStatus: [
        { statusUsulan: "DRAFT", count: 2 },
        { statusUsulan: "SIAP_USUL", count: 3 },
        { statusUsulan: "DIUSULKAN", count: 1 },
        { statusUsulan: "DITOLAK", count: 1 },
      ],
      periodeAktif: [{ id: "pr-1", nama: "Periode April" }],
      golongan: [{ id: "g-1", kode: "III/b" }],
    }),
  );
  mocks.listPeriode.mockResolvedValue(okv([periode(), periode({ id: "pr-2", nama: "Periode Oktober", tanggalEfektif: new Date("2027-10-01T00:00:00Z"), aktif: false, catatan: null })]));
});

describe("PakPage (/kenaikan-pangkat)", () => {
  it("guard dipanggil dengan peran baca HR (tanpa KEPALA/PEGAWAI) sebelum use case", async () => {
    await renderPage(PakPage, { searchParams: searchParamsOf() });
    const roles = mocks.requirePageRole.mock.calls[0][0] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN"]));
    expect(roles).not.toContain("KEPALA");
    expect(roles).not.toContain("PEGAWAI");
  });

  it("guard menolak (redirect) → halaman berhenti sebelum use case", async () => {
    mocks.requirePageRole.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(renderPage(PakPage, { searchParams: searchParamsOf() })).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.daftar).not.toHaveBeenCalled();
  });

  it("tahun default tahun berjalan; chip tahun, band, dan panel grafik bertab (tahapan bertaut ke usulan, distribusi)", async () => {
    const html = await renderPage(PakPage, { searchParams: searchParamsOf() });
    expect(mocks.daftar).toHaveBeenCalledWith(TAHUN);
    expect(mocks.ringkasan).toHaveBeenCalledWith(TAHUN);
    expect(html).toContain(`[band]Kenaikan pangkat · ${TAHUN}|2|`);
    expect(html).toContain("Memenuhi AK=7");
    expect(html).toContain("Layak ≤ 3 Bln=2");
    expect(html).toContain("Data Belum Lengkap=9");
    expect(html).toContain(`href="/kenaikan-pangkat?tahun=${TAHUN - 1}"`);
    // Daftar usulan hanya membaca `status`; "Perlu Dokumen" adalah kohort pegawai
    // (sebagian belum punya usulan), jadi tidak di-deep-link ke daftar usulan.
    expect(html).toContain('href="/kenaikan-pangkat/usulan?status=SIAP_USUL"');
    expect(html).toContain('href="/kenaikan-pangkat/usulan?status=DIUSULKAN"');
    expect(html).not.toContain("statusDokumen=");
    expect(html).not.toContain("statusUsulan=");
    expect(html).toContain("Perlu Dokumen");
    expect(html).toContain("Perlu Uji Kompetensi");
    expect(html).toContain("Total JF"); // KpPipeline nyata
    expect(html).toContain("[panel]Analisis proyeksi|Tahapan;Per bulan;Per jenjang");
    // Empat kartu KPI antrean diganti tahapan bertaut; tidak ada lagi bagian terpisah.
    expect(html).not.toContain("Antrean Tindak Lanjut");
    expect(html).toContain("[chart]"); // ada baris berbulan → distribusi tampil
  });

  it("baris proyeksi: nama, tautan detail, angka, badge bulan/periode, dan varian memenuhi", async () => {
    const html = await renderPage(PakPage, { searchParams: searchParamsOf() });
    expect(html).toContain('href="/kenaikan-pangkat/pegawai/pg-1"');
    expect(html).toContain("Sari Dewi");
    expect(html).toContain("197001012000032001");
    expect(html).toContain("Ahli Pertama");
    expect(html).toContain("III/b");
    expect(html).toContain("12.50");
    expect(html).toContain("3.457");
    expect(html).toContain("25.00");
    expect(html).toContain("18.10");
    expect(html).toContain("Maret"); // badge bulan naik
    expect(html).toContain("April"); // badge periode usulan terdekat
    expect(html).toContain("Sudah memenuhi"); // baris pg-2
    expect(html).toContain("—"); // periode usulan null
  });

  it("tahun dari query dipakai bila integer 2000–2100; di luar itu / bukan string jatuh ke tahun berjalan", async () => {
    await renderPage(PakPage, { searchParams: searchParamsOf({ tahun: String(TAHUN + 1) }) });
    expect(mocks.daftar).toHaveBeenCalledWith(TAHUN + 1);

    await renderPage(PakPage, { searchParams: searchParamsOf({ tahun: "2005" }) });
    expect(mocks.daftar).toHaveBeenCalledWith(2005);

    for (const tahun of ["abc", "1999", "2101", ["2027"]]) {
      await renderPage(PakPage, { searchParams: searchParamsOf({ tahun: tahun as string }) });
    }
    expect(mocks.daftar).toHaveBeenLastCalledWith(TAHUN);
  });

  it("pagination: >20 baris → tautan halaman 2 membawa tahun", async () => {
    const baris = Array.from({ length: 21 }, (_, i) => barisKp({ pegawaiId: `pg-${i}`, namaLengkap: `Pegawai ${i}` }));
    mocks.daftar.mockResolvedValue(okv({ tahun: TAHUN, baris, totalDiproyeksikan: 21, totalDataTidakLengkap: 0 }));
    const html = await renderPage(PakPage, { searchParams: searchParamsOf({ page: "1" }) });
    expect(html).toContain(`page=2`);
    expect(html).toContain(`tahun=${TAHUN}`);
  });

  it("totalDiproyeksikan 0 → empty state PAK belum bisa diproyeksikan (tanpa chart)", async () => {
    mocks.daftar.mockResolvedValue(okv({ tahun: TAHUN, baris: [], totalDiproyeksikan: 0, totalDataTidakLengkap: 0 }));
    const html = await renderPage(PakPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Belum ada data PAK yang dapat diproyeksikan");
    expect(html).toContain("POST /api/v1/penetapan-pak");
    expect(html).not.toContain("[chart]");
  });

  it("ada jangkar tapi tak ada yang naik pada tahun itu → pesan spesifik tahun", async () => {
    mocks.daftar.mockResolvedValue(okv({ tahun: TAHUN, baris: [], totalDiproyeksikan: 3, totalDataTidakLengkap: 0 }));
    const html = await renderPage(PakPage, { searchParams: searchParamsOf() });
    expect(html).toContain(`Tidak ada pegawai yang diproyeksikan naik pangkat pada ${TAHUN}`);
    expect(html).not.toContain("[chart]");
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.daftar.mockResolvedValue({ ok: false, error: new Error("db daftar mati") });
    await expect(renderPage(PakPage, { searchParams: searchParamsOf() })).rejects.toThrow("db daftar mati");
    mocks.daftar.mockResolvedValue(okv({ tahun: TAHUN, baris: [], totalDiproyeksikan: 0, totalDataTidakLengkap: 0 }));
    mocks.ringkasan.mockResolvedValue({ ok: false, error: new Error("db ringkasan mati") });
    await expect(renderPage(PakPage, { searchParams: searchParamsOf() })).rejects.toThrow("db ringkasan mati");
  });
});

describe("UsulanPage (/kenaikan-pangkat/usulan)", () => {
  it("tanpa filter: tanpa kunci statusUsulan, actorRole dari session", async () => {
    await renderPage(UsulanPage, { searchParams: searchParamsOf() });
    expect(mocks.usulanPageData).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 20, actorRole: "ADMIN" }),
    );
    expect(mocks.usulanPageData.mock.calls[0][0].statusUsulan).toBeUndefined();
  });

  it("status string non-kosong diteruskan; kosong/array tidak", async () => {
    await renderPage(UsulanPage, { searchParams: searchParamsOf({ status: "SIAP_USUL" }) });
    expect(mocks.usulanPageData.mock.calls[0][0].statusUsulan).toBe("SIAP_USUL");

    await renderPage(UsulanPage, { searchParams: searchParamsOf({ status: "" }) });
    expect(mocks.usulanPageData.mock.calls[1][0].statusUsulan).toBeUndefined();

    await renderPage(UsulanPage, { searchParams: searchParamsOf({ status: ["DRAFT"] }) });
    expect(mocks.usulanPageData.mock.calls[2][0].statusUsulan).toBeUndefined();
  });

  it("ringkasan per status dan opsi filter berhitung (status tanpa entri tanpa angka)", async () => {
    const html = await renderPage(UsulanPage, { searchParams: searchParamsOf() });
    expect(html).toContain("2 usulan");
    expect(html).toContain("Draft / ditolak");
    expect(html).toContain("=Semua Status (7)");
    expect(html).toContain("DRAFT=Draft (2)");
    expect(html).toContain("SIAP_USUL=Siap Usul (3)");
    expect(html).toContain("SIAP_VERIFIKASI=Siap Verifikasi|"); // tanpa count, label polos
  });

  it("baris usulan: identitas, golongan, badge AK/dokumen/uji/status + tooltip, aksi", async () => {
    const html = await renderPage(UsulanPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Sari Dewi");
    expect(html).toContain("III/b → III/c");
    expect(html).toContain("150.000");
    expect(html).toContain("Memenuhi"); // statusAk true
    expect(html).toContain("Belum Lengkap");
    expect(html).toContain("Perlu");
    expect(html).toContain("Siap Usul");
    expect(html).toContain("Sudah lolos verifikasi"); // tooltip deskripsi status
    expect(html).toContain("Periode April");
    expect(html).toContain("Feb 2026"); // tanggal dibuat
    expect(html).toContain("[ubah:DIUSULKAN]");
    expect(html).toContain("[hapus:u-1]");
    // Baris kedua: varian kebalikan + fallback null.
    expect(html).toContain("Belum<"); // statusAk false
    expect(html).toContain("Lengkap"); // dokumen LENGKAP
    expect(html).toContain("Lulus"); // uji kompetensi LULUS
    expect(html).toContain("Draft");
    expect(html).toContain("— → III/c"); // golonganAwal null
  });

  it("empty state: tanpa filter vs dengan filter", async () => {
    mocks.usulanPageData.mockResolvedValue(
      okv({ rows: [], total: 0, countByStatus: [], periodeAktif: [], golongan: [] }),
    );
    const html = await renderPage(UsulanPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Belum ada usulan");
    expect(html).toContain("Buat usulan dari halaman PAK pegawai");

    const htmlFilter = await renderPage(UsulanPage, { searchParams: searchParamsOf({ status: "SIAP_USUL" }) });
    expect(htmlFilter).toContain("Tidak ada usulan dengan status Siap Usul");
  });

  it("pagination membawa filter status; skip mengikuti halaman", async () => {
    mocks.usulanPageData.mockResolvedValue(
      okv({ rows: [], total: 45, countByStatus: [], periodeAktif: [], golongan: [] }),
    );
    await renderPage(UsulanPage, { searchParams: searchParamsOf({ status: "DRAFT", page: "2" }) });
    expect(mocks.usulanPageData).toHaveBeenCalledWith(expect.objectContaining({ skip: 20, statusUsulan: "DRAFT" }));
    const html = await renderPage(UsulanPage, { searchParams: searchParamsOf({ status: "DRAFT", page: "2" }) });
    expect(html).toContain("page=2");
    expect(html).toContain("status=DRAFT");
  });

  it("status tak dikenal diabaikan (tidak diteruskan ke query enum)", async () => {
    mocks.usulanPageData.mockResolvedValue(
      okv({ rows: [], total: 0, countByStatus: [], periodeAktif: [], golongan: [] }),
    );
    const html = await renderPage(UsulanPage, { searchParams: searchParamsOf({ status: "BOGUS" }) });
    const input = mocks.usulanPageData.mock.calls.at(-1)?.[0] as Record<string, unknown>;
    expect(input).not.toHaveProperty("statusUsulan");
    expect(html).not.toContain("status=BOGUS");
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.usulanPageData.mockResolvedValue({ ok: false, error: new Error("db usulan mati") });
    await expect(renderPage(UsulanPage, { searchParams: searchParamsOf() })).rejects.toThrow("db usulan mati");
  });
});

describe("PeriodePage (/kenaikan-pangkat/periode)", () => {
  it("guard dipanggil dengan peran baca HR", async () => {
    await renderPage(PeriodePage, { searchParams: searchParamsOf() });
    const roles = mocks.requirePageRole.mock.calls[0][0] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN"]));
    expect(roles).not.toContain("PEGAWAI");
    expect(mocks.listPeriode).toHaveBeenCalledWith({});
  });

  it("daftar periode: bulan dari tanggal efektif, status aktif/nonaktif, catatan null, tombol aksi", async () => {
    const html = await renderPage(PeriodePage, { searchParams: searchParamsOf() });
    expect(html).toContain("Daftar Periode (2)");
    expect(html).toContain("Periode April");
    expect(html).toContain("April"); // NAMA_BULAN[4]
    expect(html).toContain("Oktober");
    expect(html).toContain("Aktif");
    expect(html).toContain("Nonaktif");
    expect(html).toContain("Persetujuan BKN");
    expect(html).toContain("-"); // catatan null pr-2 → strip
    expect(html).toContain("[tambah-periode]");
    expect(html).toContain("[edit-periode:2027-04-01:aktif]");
    expect(html).toContain("[edit-periode:2027-10-01:nonaktif]");
    expect(html).toContain("[hapus-periode:pr-1]");
  });

  it("kosong → empty state", async () => {
    mocks.listPeriode.mockResolvedValue(okv([]));
    const html = await renderPage(PeriodePage, { searchParams: searchParamsOf() });
    expect(html).toContain("Belum ada periode");
    expect(html).toContain("Tambah periode pertama");
  });

  it("pagination mengiris daftar di server (page 2 → skip 20)", async () => {
    const banyak = Array.from({ length: 21 }, (_, i) => periode({ id: `pr-${i}`, nama: `Periode ${i}` }));
    mocks.listPeriode.mockResolvedValue(okv(banyak));
    const html = await renderPage(PeriodePage, { searchParams: searchParamsOf({ page: "2" }) });
    expect(html).toContain("Daftar Periode (21)");
    expect(html).not.toContain("Periode 0</td>"); // irisan halaman 2 hanya pr-20
    expect(html).toContain("Periode 20");
    expect(html).toContain("page=2");
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.listPeriode.mockResolvedValue({ ok: false, error: new Error("db periode mati") });
    await expect(renderPage(PeriodePage, { searchParams: searchParamsOf() })).rejects.toThrow("db periode mati");
  });
});
