/**
 * Halaman detail /perencanaan/rencana/[periodeId] dan /perencanaan/formasi/[id]:
 * scope KEPALA, status periode (final/aktif/berikutnya), badge rencana, saran promosi,
 * baris pengadaan, pagination dua tabel, 404, tombol tulis hanya ADMIN/SUPER_ADMIN.
 * Resolver composition di-mock; render lewat SSR statis.
 */

import { createElement, Fragment } from "react";
import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { paramsOf, renderPage, searchParamsOf } from "./helpers/render-page";
import { PeriodePerencanaan } from "../src/core/entities/PeriodePerencanaan";
import { RencanaPenugasan } from "../src/core/entities/RencanaPenugasan";
import { JenisRencana } from "../src/generated/prisma/enums";
import { NotFoundError } from "../src/core/errors/domain-error";

const mocks = hoisted(() => ({
  requirePageRole: vi.fn(),
  requireScopedPage: vi.fn(),
  ensurePeriode: vi.fn(),
  findPeriode: vi.fn(),
  listPeriode: vi.fn(),
  pageData: vi.fn(),
  formasiData: vi.fn(),
  kebutuhanFormData: vi.fn(),
  penugasanFormData: vi.fn(),
  saran: vi.fn(),
  rekomendasi: vi.fn(),
  opsiSatker: vi.fn(),
  formasiEditDialog: vi.fn(() => "[edit-formasi]"),
  // Filter bar di-mock, tapi ringkasan dan aksi halaman tetap dirender.
  rencanaFilterBar: vi.fn((props: { summary?: string; actions?: unknown }) =>
    createElement(Fragment, null, props.summary, props.actions as never),
  ),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("@/shared/lib/authz", () => ({
  requirePageRole: mocks.requirePageRole,
  requireScopedPage: mocks.requireScopedPage,
  scopeKepalaKosong: (s: string[] | null) => s !== null && s.length === 0,
}));
vi.mock("next/navigation", () => ({ notFound: mocks.notFound }));
vi.mock("@/application/composition/periode-perencanaan", () => ({
  resolveEnsurePeriodePerencanaanUseCase: () => ({ execute: mocks.ensurePeriode }),
  resolveFindPeriodePerencanaanUseCase: () => ({ execute: mocks.findPeriode }),
  resolveListPeriodePerencanaanUseCase: () => ({ execute: mocks.listPeriode }),
}));
vi.mock("@/application/composition/perencanaan", () => ({
  resolveGetRencanaPeriodePageDataUseCase: () => ({ execute: mocks.pageData }),
  resolveGetFormasiDetailPageDataUseCase: () => ({ execute: mocks.formasiData }),
  resolveGetKebutuhanFormDataUseCase: () => ({ execute: mocks.kebutuhanFormData }),
  resolveGetPenugasanFormDataUseCase: () => ({ execute: mocks.penugasanFormData }),
}));
vi.mock("@/application/composition/abk", () => ({
  resolveSaranPromosiUseCase: () => ({ execute: mocks.saran }),
  resolveRekomendasiPenugasanUseCase: () => ({ execute: mocks.rekomendasi }),
}));
vi.mock("@/application/composition/pegawai", () => ({
  resolveOpsiSatkerUseCase: () => ({ execute: mocks.opsiSatker }),
}));
// Komponen klien (form/drawer/tombol aksi): bukan isi halaman, menarik server action.
vi.mock("../src/app/(dashboard)/perencanaan/rencana/rencana-filter-bar", () => ({
  RencanaFilterBar: mocks.rencanaFilterBar,
}));
vi.mock("../src/app/(dashboard)/perencanaan/rencana/rencana-form-drawer", () => ({
  RencanaFormSheet: () => "[form-rencana]",
}));
vi.mock("../src/app/(dashboard)/perencanaan/rencana/[periodeId]/finalisasi-periode-button", () => ({
  FinalisasiPeriodeButton: () => "[finalisasi]",
}));
vi.mock("../src/app/(dashboard)/perencanaan/rencana/rencana-row-actions", () => ({
  RencanaRowActions: () => "[aksi-rencana]",
}));
vi.mock("../src/app/(dashboard)/perencanaan/rencana/rencana-add-trigger", () => ({
  RencanaAddTrigger: () => "[tambah-rencana]",
}));
vi.mock("../src/app/(dashboard)/perencanaan/formasi/[id]/formasi-edit-form", () => ({
  FormasiEditDialog: mocks.formasiEditDialog,
}));
vi.mock("../src/app/(dashboard)/perencanaan/formasi/[id]/inline-buttons", () => ({
  DeleteFormasiButton: () => "[hapus-formasi]",
  DeletePenugasanButton: () => "[hapus-penugasan]",
  TutupPenugasanButton: () => "[tutup-penugasan]",
}));
vi.mock("../src/app/(dashboard)/perencanaan/formasi/[id]/rekonsiliasi-pegawai-panel", () => ({
  RekonsiliasiPegawaiPanel: () => "[rekonsiliasi]",
}));
vi.mock("../src/app/(dashboard)/perencanaan/formasi/[id]/formasi-sheets", () => ({
  KebutuhanFormSheetButton: ({
    label = "Set Kebutuhan",
    defaults,
  }: {
    label?: string;
    defaults: { tahun: number };
  }) => `[sheet-kebutuhan:${label}:${defaults.tahun}]`,
  PenugasanFormSheetButton: ({ label = "Tambah Penugasan" }: { label?: string }) =>
    `[sheet-penugasan:${label}]`,
}));
vi.mock("@/presentation/components/layout/set-breadcrumb-label", () => ({
  SetBreadcrumbLabel: () => null,
}));

import RencanaPage from "../src/app/(dashboard)/perencanaan/rencana/[periodeId]/page";
import FormasiDetailPage from "../src/app/(dashboard)/perencanaan/formasi/[id]/page";

const okv = <T>(value: T) => ({ ok: true as const, value });

const sesi = (role: string, scope: string[] | null = null) => ({
  session: { user: { id: "u-1", role } },
  scope,
});

const periode = (id: string, over: Record<string, unknown> = {}) =>
  PeriodePerencanaan.reconstitute({
    id,
    tahun: 2026,
    semester: 1,
    tanggalMulai: new Date("2026-01-01T00:00:00Z"),
    tanggalSelesai: new Date("2026-06-30T00:00:00Z"),
    finalisasiPada: null,
    finalisasiOlehId: null,
    createdAt: new Date("2025-12-01T00:00:00Z"),
    updatedAt: new Date("2025-12-01T00:00:00Z"),
    ...over,
  });

const rencana = (id: string, over: Record<string, unknown> = {}) =>
  RencanaPenugasan.reconstitute({
    id,
    tahun: 2026,
    jenis: JenisRencana.PROMOSI,
    pegawaiId: "p-1",
    formasiJabatanId: "f-1",
    periodeId: "per-1",
    tanggalEfektif: null,
    jumlah: 1,
    catatan: null,
    createdById: null,
    realisasiPada: null,
    realisasiPenugasanId: null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    deletedAt: null,
    ...over,
  });

const pageDataHasil = (over: Record<string, unknown> = {}) => ({
  rencanaRows: [
    rencana("r-1"),
    rencana("r-2", {
      pegawaiId: null,
      formasiJabatanId: "f-2",
      jenis: JenisRencana.PEGAWAI_BARU,
      jumlah: 2,
    }),
    rencana("r-3", { pegawaiId: "p-2", formasiJabatanId: null, jenis: JenisRencana.KELUAR }),
  ],
  formasiLabels: [
    { id: "f-1", jabatanNama: "Statistisi Muda", satkerNama: "BPS Provinsi Kaltara" },
    { id: "f-2", jabatanNama: "Statistisi Madya", satkerNama: "BPS Tarakan" },
  ],
  satkerOptions: [
    { id: "s-1", nama: "BPS Provinsi Kaltara" },
    { id: "s-2", nama: "BPS Tarakan" },
  ],
  pegawaiRows: [
    { id: "p-1", namaLengkap: "Budi Santoso", nip: "NIP-1", jabatan: "Statistisi", unitKerjaNama: "BPS Provinsi Kaltara" },
    { id: "p-2", namaLengkap: "Sari Dewi", nip: "NIP-2", jabatan: null, unitKerjaNama: "BPS Tarakan" },
    { id: "p-3", namaLengkap: "Ani Lestari", nip: "NIP-3", jabatan: "Statistisi", unitKerjaNama: "BPS Tarakan" },
  ],
  pegawaiTotal: 25,
  jabatanOptions: ["Statistisi"],
  formOptions: {
    pegawai: [{ id: "p-1", nama: "Budi Santoso", nip: "NIP-1" }],
    formasi: [{ id: "f-1", nama: "Statistisi Muda", satker: "BPS Provinsi Kaltara" }],
  },
  ...over,
});

const formasiDataHasil = (over: Record<string, unknown> = {}) => ({
  formasi: {
    id: "f-1",
    satkerId: "s-1",
    jabatanId: "j-1",
    satkerNama: "BPS Provinsi Kaltara",
    satkerKodeBps: "6500",
    jabatanNama: "Statistisi Muda",
    jenisJabatan: "FUNGSIONAL",
    jenjangNama: "Muda",
  },
  kebutuhan: [
    {
      id: "k-1",
      tahun: 2026,
      kebutuhan: 5,
      detail: [
        { jenjangNama: "Muda", jumlah: 3 },
        { jenjangNama: "Pertama", jumlah: 2 },
      ],
      existingAktual: 3,
    },
    { id: "k-2", tahun: 2027, kebutuhan: 4, detail: [], existingAktual: 6 },
    { id: "k-3", tahun: 2028, kebutuhan: 2, detail: [], existingAktual: 2 },
  ],
  totalKebutuhan: 3,
  penugasan: [
    {
      id: "t-1",
      pegawaiId: "p-1",
      pegawaiNama: "Budi Santoso",
      pegawaiNip: "NIP-1",
      statusPengisian: "DEFINITIF",
      tglMulai: new Date("2026-01-15T00:00:00Z"),
      tglSelesai: null,
    },
    {
      id: "t-2",
      pegawaiId: "p-2",
      pegawaiNama: "Sari Dewi",
      pegawaiNip: "NIP-2",
      statusPengisian: "PENUGASAN",
      tglMulai: new Date("2025-06-01T00:00:00Z"),
      tglSelesai: new Date("2026-05-31T00:00:00Z"),
    },
    {
      id: "t-3",
      pegawaiId: "p-3",
      pegawaiNama: "Ani Lestari",
      pegawaiNip: "NIP-3",
      statusPengisian: "PLT",
      tglMulai: null,
      tglSelesai: null,
    },
  ],
  totalPenugasan: 25,
  jabatanKatalog: [
    { id: "j-1", nama: "Statistisi Muda", jenisJabatan: "FUNGSIONAL", jenjangNama: "Muda" },
    { id: "j-2", nama: "Pranata Komputer", jenisJabatan: "FUNGSIONAL", jenjangNama: null },
  ],
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePageRole.mockResolvedValue({ user: { id: "u-1", role: "ADMIN" } });
  mocks.requireScopedPage.mockResolvedValue(sesi("ADMIN"));
  mocks.findPeriode.mockResolvedValue(okv(periode("per-1")));
  mocks.ensurePeriode.mockResolvedValue(
    okv({ active: periode("per-1"), next: periode("per-2", { semester: 2 }) }),
  );
  mocks.listPeriode.mockResolvedValue(
    okv([
      periode("per-1"),
      periode("per-2", { semester: 2 }),
      periode("per-lama", {
        tahun: 2025,
        semester: 2,
        finalisasiPada: new Date("2025-12-20T00:00:00Z"),
      }),
    ]),
  );
  mocks.pageData.mockResolvedValue(okv(pageDataHasil()));
  mocks.formasiData.mockResolvedValue(okv(formasiDataHasil()));
  mocks.kebutuhanFormData.mockResolvedValue(
    okv({
      formasi: formasiDataHasil().formasi,
      jenjangOptions: [
        { id: "jj-1", nama: "Muda" },
        { id: "jj-2", nama: "Pertama" },
      ],
      existing: null,
    }),
  );
  mocks.penugasanFormData.mockResolvedValue(
    okv({
      formasi: formasiDataHasil().formasi,
      pegawaiOptions: [{ id: "p-9", namaLengkap: "Budi", nip: "1990" }],
    }),
  );
  mocks.saran.mockResolvedValue(
    okv([
      {
        pegawaiId: "p-1",
        namaLengkap: "Budi Santoso",
        nip: "NIP-1",
        jenjangSekarangId: "jm",
        jenjangSekarangNama: "Muda",
        jenjangTujuanId: "jp",
        jenjangTujuanNama: "Pertama",
        tahunPerkiraan: 2027,
        bulanPerkiraan: 4,
        formasiTujuanId: "f-9",
        periodeUsulanKp: {
          id: "pk-1",
          nama: "Usulan Feb 2027",
          tanggalEfektif: new Date("2027-02-01T00:00:00Z"),
        },
        keterangan: [],
      },
    ]),
  );
  mocks.rekomendasi.mockResolvedValue(
    okv([
      {
        id: "p-9",
        namaLengkap: "Calon Pengisi",
        nip: "NIP-9",
        jabatan: "Statistisi",
        jabatanPenugasan: null,
        jenisJabatan: "FUNGSIONAL",
        jenjangJabatanId: null,
        score: 80,
        alasan: [],
      },
    ]),
  );
  mocks.opsiSatker.mockResolvedValue(
    okv({ satker: [{ id: "s-1", nama: "BPS Provinsi Kaltara" }] }),
  );
});

describe("RencanaPage (detail periode)", () => {
  const props = (sp: Record<string, string | string[] | undefined> = {}) => ({
    params: paramsOf({ periodeId: "per-1" }),
    searchParams: searchParamsOf(sp),
  });

  it("guard memakai peran dashboard (PEGAWAI tidak termasuk)", async () => {
    await renderPage(RencanaPage, props());
    const roles = mocks.requireScopedPage.mock.calls[0][0] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "KEPALA"]));
    expect(roles).not.toContain("PEGAWAI");
  });

  it("periode tidak ditemukan → 404", async () => {
    mocks.findPeriode.mockResolvedValue({ ok: false, error: new NotFoundError("Periode", "per-x") });
    await expect(renderPage(RencanaPage, props())).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mocks.notFound).toHaveBeenCalledTimes(1);
  });

  it("scope KEPALA kosong → empty state eksplisit, data halaman tidak diambil", async () => {
    mocks.requireScopedPage.mockResolvedValue(sesi("KEPALA", []));
    const html = await renderPage(RencanaPage, props());
    expect(html).toContain("Belum ada data dalam lingkup Anda");
    expect(mocks.pageData).not.toHaveBeenCalled();
  });

  it("ADMIN dapat menulis: form pengadaan, finalisasi, aksi per baris; scope null → tanpa batas", async () => {
    const html = await renderPage(RencanaPage, props());
    expect(html).toContain("[form-rencana]");
    expect(html).toContain("[finalisasi]");
    expect(html).toContain("[aksi-rencana]");
    expect(html).toContain("[tambah-rencana]");
    expect(mocks.pageData).toHaveBeenCalledWith(
      expect.objectContaining({ scopeSatkerIds: null, includeFormOptions: true }),
    );
  });

  it("KEPALA hanya membaca: tanpa tombol tulis dan kolom aksi; scope diteruskan", async () => {
    mocks.requireScopedPage.mockResolvedValue(sesi("KEPALA", ["s-1"]));
    const html = await renderPage(RencanaPage, props());
    expect(html).not.toContain("[form-rencana]");
    expect(html).not.toContain("[finalisasi]");
    expect(html).not.toContain("[aksi-rencana]");
    expect(html).not.toContain("[tambah-rencana]");
    expect(mocks.pageData).toHaveBeenCalledWith(
      expect.objectContaining({ scopeSatkerIds: ["s-1"], includeFormOptions: false }),
    );
  });

  it("status aktif: label periode, rentang, jumlah rencana, tab periode (final diberi penanda)", async () => {
    const html = await renderPage(RencanaPage, props());
    expect(html).toContain("Tahun 2026 Semester 1");
    expect(html).toContain("1 Januari 2026 – 30 Juni 2026");
    expect(html).toContain("· 3 rencana");
    expect(html).toContain('href="/perencanaan/rencana/per-1"');
    expect(html).toContain("2025 · S2 · Final");
  });

  it("status final: rencana terkunci, tanpa tombol finalisasi/tambah", async () => {
    mocks.findPeriode.mockResolvedValue(
      okv(periode("per-1", { finalisasiPada: new Date("2026-06-25T00:00:00Z") })),
    );
    const html = await renderPage(RencanaPage, props());
    expect(html).toContain("Sudah difinalisasi");
    expect(html).toContain("terkunci sebagai baseline periode berikutnya");
    expect(html).not.toContain("[finalisasi]");
    expect(html).not.toContain("[tambah-rencana]");
  });

  it("status berikutnya: periode yang dilihat bukan periode aktif", async () => {
    mocks.findPeriode.mockResolvedValue(okv(periode("per-2", { semester: 2 })));
    const html = await renderPage(RencanaPage, {
      params: paramsOf({ periodeId: "per-2" }),
      searchParams: searchParamsOf(),
    });
    expect(html).toContain("· periode berikutnya");
  });

  it("parsing filter: dipangkas, jenisRencana tak valid dibuang, page minimal 1", async () => {
    await renderPage(
      RencanaPage,
      props({ search: "  budi ", satkerId: "s-1", jabatan: "Statistisi", jenisRencana: "BOGUS", page: "0" }),
    );
    expect(mocks.pageData).toHaveBeenCalledWith(
      expect.objectContaining({
        search: "budi",
        satkerIdFilter: "s-1",
        jabatan: "Statistisi",
        page: 1,
        pageSize: 20,
      }),
    );
    expect(mocks.pageData.mock.calls[0][0]).not.toHaveProperty("jenisRencana");

    await renderPage(RencanaPage, props({ jenisRencana: "MUTASI", page: "2" }));
    expect(mocks.pageData.mock.calls[1][0]).toMatchObject({ jenisRencana: "MUTASI", page: 2 });
  });

  it("isi tabel: badge jenis rencana, formasi tujuan, saran promosi, pengadaan sebagai baris semu", async () => {
    const html = await renderPage(RencanaPage, props());
    expect(html).toContain("Budi Santoso");
    expect(html).toContain("NIP-1");
    expect(html).toContain("Promosi");
    expect(html).toContain("Jabatan tujuan: Statistisi Muda");
    // Saran promosi: jenjang tujuan + periode usulan.
    expect(html).toContain("Kandidat Promosi → Pertama · usul Usulan Feb 2027");
    // Pegawai direncanakan keluar: tanpa jabatan → tooltip keluar instansi, tanpa tombol tambah.
    expect(html).toContain("Sari Dewi");
    expect(html).toContain("Jabatan tujuan: Keluar dari instansi");
    expect(html).toContain("Sudah direncanakan keluar");
    // Pegawai tanpa rencana.
    expect(html).toContain("Ani Lestari");
    expect(html).toContain("Belum ada rencana");
    // Pengadaan (PEGAWAI_BARU tanpa pegawai) tampil di halaman 1.
    expect(html).toContain("Slot baru");
    expect(html).toContain("Statistisi Madya");
    expect(html).toContain("BPS Tarakan");
  });

  it("pengadaan disembunyikan saat ada pencarian/filter jenis yang tidak relevan atau bukan halaman 1", async () => {
    const cari = await renderPage(RencanaPage, props({ search: "budi" }));
    expect(cari).not.toContain("Slot baru");
    const mutasi = await renderPage(RencanaPage, props({ jenisRencana: "MUTASI" }));
    expect(mutasi).not.toContain("Slot baru");
    const hal2 = await renderPage(RencanaPage, props({ page: "2" }));
    expect(hal2).not.toContain("Slot baru");
    // Filter jenis Pegawai Baru tetap menampilkannya.
    const pengadaan = await renderPage(RencanaPage, props({ jenisRencana: "PEGAWAI_BARU" }));
    expect(pengadaan).toContain("Slot baru");
  });

  it("tanpa baris sama sekali → pesan kosong tabel", async () => {
    mocks.pageData.mockResolvedValue(
      okv(pageDataHasil({ rencanaRows: [], pegawaiRows: [], pegawaiTotal: 0 })),
    );
    const html = await renderPage(RencanaPage, props());
    expect(html).toContain("Tidak ada pegawai yang cocok");
  });

  it("pagination membawa filter", async () => {
    const html = await renderPage(
      RencanaPage,
      props({ search: "budi", satkerId: "s-1", jabatan: "Statistisi" }),
    );
    expect(html).toContain("search=budi");
    expect(html).toContain("satkerId=s-1");
    expect(html).toContain("jabatan=Statistisi");
    expect(html).toContain("page=2");
  });

  it("error domain dari use case data halaman tidak ditelan", async () => {
    mocks.pageData.mockResolvedValue({ ok: false, error: new Error("gagal memuat rencana") });
    await expect(renderPage(RencanaPage, props())).rejects.toThrow("gagal memuat rencana");
  });
});

describe("FormasiDetailPage", () => {
  const props = (sp: Record<string, string | string[] | undefined> = {}) => ({
    params: paramsOf({ id: "f-1" }),
    searchParams: searchParamsOf(sp),
  });

  it("guard memakai peran baca HR; pagination dua tabel diteruskan sebagai skip/take", async () => {
    await renderPage(FormasiDetailPage, props({ kebutuhanPage: "2", penugasanPage: "abc" }));
    const roles = mocks.requirePageRole.mock.calls[0][0] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN"]));
    expect(roles).not.toContain("KEPALA");
    expect(roles).not.toContain("PEGAWAI");
    expect(mocks.formasiData).toHaveBeenCalledWith({
      formasiId: "f-1",
      kebutuhanSkip: 10,
      kebutuhanTake: 10,
      penugasanSkip: 0,
      penugasanTake: 10,
    });
  });

  it("formasi tidak ada → 404", async () => {
    mocks.formasiData.mockResolvedValue(okv(formasiDataHasil({ formasi: null })));
    await expect(renderPage(FormasiDetailPage, props())).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mocks.notFound).toHaveBeenCalledTimes(1);
  });

  it("render: judul + badge satker/jenis/jenjang, tabel kebutuhan dengan selisih bertanda dan rincian jenjang", async () => {
    const html = await renderPage(FormasiDetailPage, props());
    expect(html).toContain("Statistisi Muda");
    expect(html).toContain("BPS Provinsi Kaltara (6500)");
    expect(html).toContain("Fungsional");
    expect(html).toContain("Muda");
    // 2026: kebutuhan 5, terisi 3 → kekurangan +2; rincian jenjang digabung.
    expect(html).toContain("+2");
    expect(html).toContain("Muda: 3 · Pertama: 2");
    expect(html).toContain("[sheet-kebutuhan:Ubah:2026]");
    expect(html).toContain("[sheet-penugasan:Tambah Penugasan]");
    // 2027: kebutuhan 4, terisi 6 → kelebihan -2; tanpa rincian → em dash.
    expect(html).toContain("-2");
    expect(html).toContain("—");
    // 2028: kebutuhan = terisi → selisih 0 tanpa tanda.
    expect(html).toContain("2028");
    expect(html).toContain(">0<");
  });

  it("tabel penugasan: nama + NIP, label status, tanggal, aktif vs selesai, tombol per baris", async () => {
    const html = await renderPage(FormasiDetailPage, props());
    expect(html).toContain('href="/pegawai/p-1"');
    expect(html).toContain("NIP-1");
    expect(html).toContain("Definitif");
    expect(html).toContain("15 Jan 2026");
    expect(html).toContain("Aktif");
    expect(html).toContain("[tutup-penugasan]");
    expect(html).toContain("Penugasan");
    expect(html).toContain("31 Mei 2026");
    expect(html).toContain("[hapus-penugasan]");
    // PLT tanpa tanggal mulai → strip.
    expect(html).toContain("Pelaksana Tugas (Plt)");
  });

  it("opsi form edit: keterangan jabatan memakai jenis · jenjang, defaults dari formasi", async () => {
    await renderPage(FormasiDetailPage, props());
    expect(mocks.formasiEditDialog).toHaveBeenCalled();
    const dialogProps = (mocks.formasiEditDialog.mock.calls as unknown[][])[0][0] as Record<
      string,
      unknown
    >;
    expect(dialogProps.jabatanOptions).toEqual([
      { id: "j-1", nama: "Statistisi Muda", keterangan: "FUNGSIONAL · Muda" },
      { id: "j-2", nama: "Pranata Komputer", keterangan: "FUNGSIONAL" },
    ]);
    expect(dialogProps.defaults).toEqual({ satkerId: "s-1", jabatanId: "j-1" });
  });

  it("rekomendasi penugasan diminta untuk formasi ini, panel rekonsiliasi dirender", async () => {
    const html = await renderPage(FormasiDetailPage, props());
    expect(mocks.rekomendasi).toHaveBeenCalledWith("f-1", 8);
    expect(html).toContain("[rekonsiliasi]");
    expect(html).toContain("Zona Berbahaya");
    expect(html).toContain("[hapus-formasi]");
  });

  it("kebutuhan kosong → pesan set kebutuhan; penugasan kosong → pesan tambah penugasan", async () => {
    mocks.formasiData.mockResolvedValue(
      okv(formasiDataHasil({ kebutuhan: [], totalKebutuhan: 0, penugasan: [], totalPenugasan: 0 })),
    );
    const html = await renderPage(FormasiDetailPage, props());
    expect(html).toContain("Belum ada angka kebutuhan tahunan");
    expect(html).toContain("Belum ada penugasan");
  });

  it("pagination kedua tabel membawa parameter halaman satunya", async () => {
    // Kedua tabel multi-halaman supaya kedua pagination ikut dirender (hideWhenSinglePage).
    mocks.formasiData.mockResolvedValue(okv(formasiDataHasil({ totalKebutuhan: 25 })));
    const html = await renderPage(FormasiDetailPage, props({ kebutuhanPage: "1", penugasanPage: "1" }));
    // pageParam yang diganti ditulis terakhir oleh buildPageHref — urutan query tiap tabel berbeda.
    expect(html).toContain("penugasanPage=1&amp;kebutuhanPage=2");
    expect(html).toContain("kebutuhanPage=1&amp;penugasanPage=2");
  });

  it("error domain dari salah satu use case tidak ditelan", async () => {
    mocks.formasiData.mockResolvedValue({ ok: false, error: new Error("db formasi mati") });
    await expect(renderPage(FormasiDetailPage, props())).rejects.toThrow("db formasi mati");

    vi.clearAllMocks();
    mocks.requirePageRole.mockResolvedValue({ user: { id: "u-1", role: "ADMIN" } });
    mocks.formasiData.mockResolvedValue(okv(formasiDataHasil()));
    mocks.kebutuhanFormData.mockResolvedValue(
      okv({ formasi: formasiDataHasil().formasi, jenjangOptions: [], existing: null }),
    );
    mocks.penugasanFormData.mockResolvedValue(
      okv({ formasi: formasiDataHasil().formasi, pegawaiOptions: [] }),
    );
    mocks.rekomendasi.mockResolvedValue(okv([]));
    mocks.opsiSatker.mockResolvedValue({ ok: false, error: new Error("opsi satker gagal") });
    await expect(renderPage(FormasiDetailPage, props())).rejects.toThrow("opsi satker gagal");
  });
});
