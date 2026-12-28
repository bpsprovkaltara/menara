/**
 * Halaman ringkasan Perencanaan (root), Peta Jabatan, Penempatan, dan Proyeksi:
 * guard peran, parsing searchParams, scope KEPALA, empty state, cabang kondisional.
 * Resolver composition di-mock; render lewat SSR statis.
 */

import { createElement, Fragment, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { renderPage, searchParamsOf } from "./helpers/render-page";

const mocks = hoisted(() => ({
  requirePageRole: vi.fn(),
  requireScopedPage: vi.fn(),
  rekap: vi.fn(),
  peta: vi.fn(),
  proyeksi: vi.fn(),
  papan: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => ({
  requirePageRole: mocks.requirePageRole,
  requireScopedPage: mocks.requireScopedPage,
  scopeKepalaKosong: (s: string[] | null) => s !== null && s.length === 0,
}));
vi.mock("@/application/composition/abk", () => ({
  resolveRekapSelisihUseCase: () => ({ execute: mocks.rekap }),
  resolvePetaJabatanUseCase: () => ({ execute: mocks.peta }),
  resolveProyeksiPerencanaanUseCase: () => ({ execute: mocks.proyeksi }),
}));
vi.mock("@/application/composition/penugasan-jabatan", () => ({
  resolvePapanPenempatanUseCase: () => ({ execute: mocks.papan }),
}));
// Komponen klien (dialog/form/filter/grafik): bukan isi halaman, menarik server action.
vi.mock("@/presentation/components/import/workbook-import-dialog", () => ({
  WorkbookImportDialog: () => "[import]",
}));
vi.mock("@/presentation/components/app/satker-filter-chips", () => ({
  SatkerFilterChipsNav: () => "[satker-chips]",
}));
vi.mock("../src/app/(dashboard)/perencanaan/formasi/formasi-form-drawer", () => ({
  FormasiFormSheet: () => "[form-formasi]",
}));
vi.mock("../src/app/(dashboard)/perencanaan/peta-jabatan/peta-jabatan-filter", () => ({
  PetaJabatanFilterBar: (p: { summary?: string; actions?: unknown }) =>
    createElement(Fragment, null, "[filter-peta]", p.summary, p.actions as never),
}));
vi.mock("../src/app/(dashboard)/perencanaan/formasi/formasi-row-actions", () => ({
  FormasiRowActions: () => "[aksi-formasi]",
}));
vi.mock("../src/app/(dashboard)/perencanaan/penempatan/papan-penempatan-view", () => ({
  PapanPenempatanView: () => "[papan]",
}));
vi.mock("../src/app/(dashboard)/perencanaan/proyeksi/proyeksi-matrix", () => ({
  ProyeksiMatrix: () => "[matrix]",
}));
// Panel grafik bertab hanya merender tab aktif; di test semua tab dirender.
vi.mock("@/presentation/components/app/panel-grafik", () => ({
  PanelGrafik: (p: { judul: string; tab: Array<{ id: string; label: string; isi: ReactNode }> }) =>
    createElement(
      "div",
      null,
      `[panel]${p.judul}|${p.tab.map((t) => t.label).join(";")}`,
      ...p.tab.map((t) => createElement("section", { key: t.id }, t.isi)),
    ),
}));
vi.mock("../src/app/(dashboard)/perencanaan/grafik-perencanaan", () => ({
  AlurPegawaiChart: () => "[alur]",
  SelisihSatkerChart: () => "[selisih]",
}));

import PerencanaanPage from "../src/app/(dashboard)/perencanaan/page";
import PetaJabatanPage from "../src/app/(dashboard)/perencanaan/peta-jabatan/page";
import PenempatanPage from "../src/app/(dashboard)/perencanaan/penempatan/page";
import ProyeksiPage from "../src/app/(dashboard)/perencanaan/proyeksi/page";

const okv = <T>(value: T) => ({ ok: true as const, value });

/** Satu baris rekap per satker × tahun — bentuk RekapSelisihBaris. */
const rekapBaris = (over: Record<string, unknown> = {}) => ({
  satkerId: "s-1",
  satkerNama: "BPS Provinsi Kaltara",
  satkerKode: "6500",
  tahun: 2026,
  kebutuhan: 30,
  existingAktual: 25,
  selisihAktual: 5,
  selisih: 5,
  jumlahJabatan: 4,
  pegawaiAktif: 28,
  pegawaiTersedia: 26,
  terpetakanFormasi: 24,
  belumTerpetakan: 1,
  konflik: 1,
  tugasBelajar: 1,
  statusTidakLengkap: 1,
  selisihRiil: 4,
  ...over,
});

const rekapHasil = (over: Record<string, unknown> = {}) => ({
  baris: [
    rekapBaris(),
    rekapBaris({
      satkerId: "s-2",
      satkerNama: "BPS Tarakan",
      satkerKode: "6571",
      kebutuhan: 10,
      pegawaiTersedia: 12,
      selisihRiil: -2,
    }),
  ],
  tren: [],
  tahunTersedia: [2026, 2027],
  tahunDipilih: 2026,
  tanggalAcuan: "2026-12-31",
  total: {
    kebutuhan: 40,
    existingAktual: 34,
    selisihAktual: 6,
    selisih: 6,
    pegawaiAktif: 40,
    pegawaiTersedia: 38,
    terpetakanFormasi: 24,
    belumTerpetakan: 1,
    konflik: 1,
    tugasBelajar: 1,
    statusTidakLengkap: 1,
    selisihRiil: 2,
    kekuranganBruto: 2,
    kelebihanBruto: 2,
  },
  ...over,
});

const petaPegawai = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  namaLengkap: `Pegawai ${id}`,
  nip: `NIP-${id}`,
  jabatan: "Statistisi",
  status: "TERPETAKAN",
  satkerId: "s-1",
  satkerNama: "BPS Provinsi Kaltara",
  satkerKode: "6500",
  statusPengisian: "DEFINITIF",
  ...over,
});

const petaSatker = (over: Record<string, unknown> = {}) => ({
  id: "s-1",
  nama: "BPS Provinsi Kaltara",
  kode: "6500",
  formasiKepalaId: "f-1",
  kepalaId: "pg-k",
  namaKepala: "Kepala Satker",
  jabatanKepalaId: "j-k",
  namaJabatanKepala: "Kepala BPS Provinsi",
  alasanDriftKepala: [],
  formasi: [
    {
      id: "f-1",
      jabatanId: "j-1",
      namaJabatan: "Statistisi Muda",
      jenisJabatan: "FUNGSIONAL",
      jenjangJabatanId: null,
      jenjangJabatan: "Muda",
      kebutuhan: 3,
      adaKebutuhanTahunIni: true,
      existingAktual: 2,
      gapAktual: 1,
      pegawai: [petaPegawai("p-1")],
    },
    {
      id: "f-2",
      jabatanId: "j-2",
      namaJabatan: "Statistisi Pertama",
      jenisJabatan: "FUNGSIONAL",
      jenjangJabatanId: null,
      jenjangJabatan: null,
      kebutuhan: 1,
      adaKebutuhanTahunIni: false,
      existingAktual: 0,
      gapAktual: 1,
      pegawai: [],
    },
  ],
  belumTerpetakan: [petaPegawai("p-bt", { status: "BELUM_TERPETAKAN", statusPengisian: null })],
  konflik: [petaPegawai("p-k", { status: "KONFLIK" })],
  tugasBelajar: [petaPegawai("p-tb", { status: "TUGAS_BELAJAR", statusPengisian: null })],
  statusTidakLengkap: [petaPegawai("p-st", { status: "STATUS_TIDAK_LENGKAP", statusPengisian: null })],
  ...over,
});

const petaHasil = (over: Record<string, unknown> = {}) => ({
  tahun: 2026,
  tahunTersedia: [2026, 2027],
  satkerOptions: [
    { id: "s-1", nama: "BPS Provinsi Kaltara", kode: "6500", totalKebutuhan: 30, totalAktual: 25 },
    { id: "s-2", nama: "BPS Tarakan", kode: "6571", totalKebutuhan: 10, totalAktual: 12 },
  ],
  jenjangOptions: [{ id: "jm", nama: "Muda" }],
  jabatanOptions: [{ id: "j-1", nama: "Statistisi Muda", keterangan: "FUNGSIONAL · Muda" }],
  satkerAktif: "s-1",
  lintasSatker: false,
  satker: [petaSatker()],
  ringkasan: {
    pegawaiAktif: 6,
    terpetakan: 1,
    belumTerpetakan: 1,
    konflik: 1,
    tugasBelajar: 1,
    statusTidakLengkap: 1,
  },
  ...over,
});

const papanHasil = () => ({
  satker: { id: "s-1", nama: "BPS Provinsi Kaltara", kode: "6500" },
  tahun: 2026,
  kursi: [
    {
      formasiJabatanId: "f-1",
      jabatanId: "j-1",
      namaJabatan: "Statistisi Muda",
      kebutuhan: 3,
      pengisi: [
        {
          penugasanId: "t-1",
          pegawaiId: "p-1",
          namaLengkap: "Pegawai p-1",
          statusPengisian: "DEFINITIF",
        },
      ],
    },
    {
      formasiJabatanId: "f-2",
      jabatanId: "j-2",
      namaJabatan: "Statistisi Pertama",
      kebutuhan: 1,
      pengisi: [],
    },
  ],
  belumDitempatkan: [
    {
      pegawaiId: "p-9",
      namaLengkap: "Pegawai Bebas",
      nip: "NIP-9",
      jabatanSumber: "Statistisi",
      jabatanId: "j-2",
      formasiCocok: ["f-2"],
    },
  ],
});

const proyeksiSatker = () => ({
  id: "s-1",
  nama: "BPS Provinsi Kaltara",
  kode: "6500",
  formasi: [],
  footerPerTahun: {},
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePageRole.mockResolvedValue({ user: { id: "u-1", role: "ADMIN" } });
  mocks.requireScopedPage.mockResolvedValue({ session: { user: { id: "u-1", role: "ADMIN" } }, scope: null });
  mocks.rekap.mockResolvedValue(okv(rekapHasil()));
  mocks.peta.mockResolvedValue(okv(petaHasil()));
  mocks.papan.mockResolvedValue(okv(papanHasil()));
  mocks.proyeksi.mockResolvedValue(
    okv({
      tahunBerjalan: 2026,
      tahunKolom: [2026, 2027],
      satkerOptions: [
        { id: "s-1", nama: "BPS Provinsi Kaltara", kode: "6500", totalKebutuhan: 30, totalAktual: 25 },
      ],
      satkerAktif: "s-1",
      satker: [proyeksiSatker()],
      rencanaDiabaikan: [],
    }),
  );
});

describe("PerencanaanPage (ringkasan ABK)", () => {
  it("guard memakai peran baca HR — tanpa KEPALA/PEGAWAI; tahun 4 digit dari query diteruskan", async () => {
    await renderPage(PerencanaanPage, { searchParams: searchParamsOf({ tahun: "2027" }) });
    const roles = mocks.requirePageRole.mock.calls[0][0] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN"]));
    expect(roles).not.toContain("KEPALA");
    expect(roles).not.toContain("PEGAWAI");
    expect(mocks.rekap).toHaveBeenCalledWith({ tahun: 2027 });
  });

  it("parsing tahun: array pakai elemen pertama, bukan 4 digit dibuang", async () => {
    await renderPage(PerencanaanPage, { searchParams: searchParamsOf({ tahun: ["2026", "2027"] }) });
    expect(mocks.rekap).toHaveBeenCalledWith({ tahun: 2026 });
    await renderPage(PerencanaanPage, { searchParams: searchParamsOf({ tahun: "abc" }) });
    expect(mocks.rekap).toHaveBeenCalledWith({ tahun: undefined });
  });

  it("render penuh: headline kekurangan, persen pemenuhan, chip tahun, chip kebocoran yang bisa diklik", async () => {
    const html = await renderPage(PerencanaanPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Perencanaan Kebutuhan (ABK)");
    expect(html).toContain("Tahun kebutuhan");
    expect(html).toContain("Kondisi pegawai per 2026-12-31");
    expect(html).toContain('href="/perencanaan?tahun=2026"');
    expect(html).toContain("Kekurangan 4 pegawai di 1 satker — terbesar di BPS Provinsi Kaltara (+4).");
    expect(html).toContain("95");
    // Persiapan data pindah ke Sistem › Referensi ABK; toolbar cukup satu tautan.
    expect(html).toContain('href="/perencanaan/jabatan"');
    expect(html).toContain("Referensi ABK");
    expect(html).not.toContain("[import]");
    expect(html).not.toContain('href="/perencanaan/pemetaan-nama"');
    // Chip kebocoran: label + tautan drill ke Peta Jabatan terfilter.
    expect(html).toContain("Tugas belajar");
    expect(html).toContain("Konflik satuan kerja");
    expect(html).toContain('href="/perencanaan/peta-jabatan?status=TUGAS_BELAJAR&amp;tahun=2026"');
    // Infografis: batang tersegmen kursi di hero, air terjun alur, dan selisih per satker.
    expect(html).toContain("Kursi kebutuhan");
    expect(html).toContain("[panel]Analisis formasi|Alur pegawai;Selisih per satker");
    expect(html).toContain("[alur]");
    expect(html).toContain("[selisih]");
  });

  it("tabel konsolidasi: baris satker urut gap terbesar, selisih bertanda, drill ke Peta Jabatan", async () => {
    const html = await renderPage(PerencanaanPage, { searchParams: searchParamsOf() });
    expect(html).toContain("BPS Provinsi Kaltara");
    expect(html).toContain("BPS Tarakan");
    expect(html).toContain("+4");
    expect(html).toContain("-2");
    expect(html).toContain('href="/perencanaan/peta-jabatan?satkerId=s-1&amp;tahun=2026"');
    expect(html).toContain("Buka Peta Jabatan BPS Provinsi Kaltara");
  });

  it("belum ada tahun tersedia → empty state impor + tautan kelola formasi", async () => {
    mocks.rekap.mockResolvedValue(okv(rekapHasil({ baris: [], tahunTersedia: [], tahunDipilih: null })));
    const html = await renderPage(PerencanaanPage, { searchParams: searchParamsOf() });
    expect(html).toContain("ABK belum diimpor");
    expect(html).toContain("Kelola Formasi di Peta Jabatan");
    expect(html).toContain('href="/perencanaan/peta-jabatan"');
    // Persiapan awal tetap bisa langsung dari empty state.
    expect(html).toContain("[import]");
    expect(html).toContain('href="/perencanaan/pemetaan-nama"');
  });

  it("tahun tersedia tapi tanpa baris → pesan khusus, bukan tabel kosong senyap", async () => {
    mocks.rekap.mockResolvedValue(okv(rekapHasil({ baris: [] })));
    const html = await renderPage(PerencanaanPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Belum ada kebutuhan ABK untuk tahun ini");
  });

  it("tanpa kebocoran → tanpa chip drill; satker seimbang → headline seimbang; kebutuhan 0 → 0% terpenuhi", async () => {
    mocks.rekap.mockResolvedValue(
      okv(
        rekapHasil({
          baris: [rekapBaris({ kebutuhan: 0, pegawaiTersedia: 0, selisihRiil: 0 })],
          total: {
            kebutuhan: 0,
            existingAktual: 0,
            selisihAktual: 0,
            selisih: 0,
            pegawaiAktif: 0,
            pegawaiTersedia: 0,
            terpetakanFormasi: 0,
            belumTerpetakan: 0,
            konflik: 0,
            tugasBelajar: 0,
            statusTidakLengkap: 0,
            selisihRiil: 0,
            kekuranganBruto: 0,
            kelebihanBruto: 0,
          },
        }),
      ),
    );
    const html = await renderPage(PerencanaanPage, { searchParams: searchParamsOf() });
    expect(html).toContain("seimbang di seluruh satker tahun 2026.");
    expect(html).toContain("% terpenuhi");
    expect(html).not.toContain("status=TUGAS_BELAJAR");
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.rekap.mockResolvedValue({ ok: false, error: new Error("rekap gagal") });
    await expect(renderPage(PerencanaanPage, { searchParams: searchParamsOf() })).rejects.toThrow(
      "rekap gagal",
    );
  });
});

describe("PetaJabatanPage", () => {
  it("guard memakai peran baca HR; filter dipangkas, nilai enum tak valid dibuang, tahun di luar rentang dibuang", async () => {
    await renderPage(PetaJabatanPage, {
      searchParams: searchParamsOf({
        search: "  statistisi ",
        satkerId: " s-1 ",
        status: "BOGUS",
        jenisJabatan: "JPT",
        tahun: "1999",
      }),
    });
    const roles = mocks.requirePageRole.mock.calls[0][0] as string[];
    expect(roles).not.toContain("PEGAWAI");
    expect(mocks.peta).toHaveBeenCalledWith({
      tahun: undefined,
      satkerId: "s-1",
      search: "statistisi",
      status: undefined,
      jenisJabatan: "JPT",
    });

    await renderPage(PetaJabatanPage, {
      searchParams: searchParamsOf({ status: "KONFLIK", jenisJabatan: "BOGUS", tahun: "2026.5" }),
    });
    expect(mocks.peta.mock.calls[1][0]).toMatchObject({ status: "KONFLIK", jenisJabatan: undefined });
    await renderPage(PetaJabatanPage, { searchParams: searchParamsOf({ tahun: "2000" }) });
    expect(mocks.peta.mock.calls[2][0]).toMatchObject({ tahun: 2000 });
  });

  it("render satu satker: judul formasi, badge kepala, pengisi, kebutuhan belum di-set, daftar pengecualian", async () => {
    const html = await renderPage(PetaJabatanPage, { searchParams: searchParamsOf() });
    expect(html).toContain("BPS Provinsi Kaltara · tahun 2026");
    expect(html).toContain('href="/perencanaan/formasi/f-1"');
    expect(html).toContain("Kepala Satker");
    expect(html).toContain("Fungsional - Muda");
    expect(html).toContain("Pegawai p-1");
    expect(html).toContain("Definitif");
    expect(html).toContain("Total 2 formasi");
    // Formasi tanpa baris kebutuhan → em dash + tautan set, bukan angka 1 yang menyesatkan.
    expect(html).toContain("Set Kebutuhan");
    expect(html).toContain("Belum terisi");
    expect(html).toContain("Belum Terpetakan");
    expect(html).toContain("Konflik Satuan Kerja");
    expect(html).toContain("Tugas Belajar");
    expect(html).toContain("Status Kepegawaian Tidak Lengkap");
    expect(html).toContain("[form-formasi]");
    expect(html).toContain("[aksi-formasi]");
    expect(html).toContain("[filter-peta]");
    // Tab saudara + tombol mode ubah penempatan untuk satker aktif.
    expect(html).toContain("Kursi per satker");
    expect(html).toContain('href="/perencanaan/antrean"');
    expect(html).toContain("Tempatkan 1 pegawai");
    expect(html).toContain('href="/perencanaan/penempatan?satkerId=s-1&amp;tahun=2026"');
  });

  it("tanpa pegawai belum terpetakan → tombol Ubah penempatan; lintas satker → tanpa tombol", async () => {
    mocks.peta.mockResolvedValue(okv(petaHasil({ satker: [petaSatker({ belumTerpetakan: [] })] })));
    const tanpa = await renderPage(PetaJabatanPage, { searchParams: searchParamsOf() });
    expect(tanpa).toContain("Ubah penempatan");

    mocks.peta.mockResolvedValue(okv(petaHasil({ lintasSatker: true })));
    const lintas = await renderPage(PetaJabatanPage, { searchParams: searchParamsOf() });
    expect(lintas).not.toContain("/perencanaan/penempatan?");
  });

  it("deskripsi header per cabang: lintas satker, satker aktif tak dikenal, hasil kosong", async () => {
    mocks.peta.mockResolvedValue(okv(petaHasil({ lintasSatker: true })));
    const lintas = await renderPage(PetaJabatanPage, { searchParams: searchParamsOf() });
    expect(lintas).toContain("Hasil pencarian lintas satuan kerja · tahun 2026");

    mocks.peta.mockResolvedValue(okv(petaHasil({ satkerAktif: "s-x" })));
    const takDikenal = await renderPage(PetaJabatanPage, { searchParams: searchParamsOf() });
    expect(takDikenal).toContain("Tahun 2026");
    expect(takDikenal).not.toContain("BPS Provinsi Kaltara · tahun");

    mocks.peta.mockResolvedValue(okv(petaHasil({ satker: [] })));
    const kosong = await renderPage(PetaJabatanPage, { searchParams: searchParamsOf() });
    expect(kosong).toContain("Peta jabatan tidak ditemukan");
  });

  it("lebih dari satu satker → tiap blok diberi judul nama satker", async () => {
    mocks.peta.mockResolvedValue(okv(petaHasil({ satker: [petaSatker(), petaSatker({ id: "s-2" })] })));
    const html = await renderPage(PetaJabatanPage, { searchParams: searchParamsOf() });
    expect(html).toContain("6500");
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.peta.mockResolvedValue({ ok: false, error: new Error("peta gagal") });
    await expect(renderPage(PetaJabatanPage, { searchParams: searchParamsOf() })).rejects.toThrow(
      "peta gagal",
    );
  });
});

describe("PenempatanPage", () => {
  it("header ringkas: nama satker, jumlah formasi, kursi kosong, pegawai belum ditempatkan; papan dipanggil untuk satker aktif", async () => {
    const html = await renderPage(PenempatanPage, { searchParams: searchParamsOf() });
    expect(html).toContain(
      "BPS Provinsi Kaltara · 2 formasi · 1 kursi kosong · 1 pegawai belum ditempatkan · tahun 2026",
    );
    expect(mocks.papan).toHaveBeenCalledWith("s-1", 2026);
    expect(html).toContain("[papan]");
    expect(html).toContain("[satker-chips]");
    // Mode ubah dari Formasi & Penempatan: tab saudara + kembali ke kursi satker.
    expect(html).toContain("Kursi per satker");
    expect(html).toContain("Selesai, kembali ke kursi");
    expect(html).toContain('href="/perencanaan/peta-jabatan?satkerId=s-1&amp;tahun=2026"');
  });

  it("satkerId dari query mengalahkan satker aktif; tahun dari query, bukan angka → tanpa batas", async () => {
    await renderPage(PenempatanPage, {
      searchParams: searchParamsOf({ satkerId: " s-2 ", tahun: "2027" }),
    });
    expect(mocks.peta).toHaveBeenCalledWith({ tahun: 2027 });
    expect(mocks.papan).toHaveBeenCalledWith("s-2", 2026);

    await renderPage(PenempatanPage, { searchParams: searchParamsOf({ tahun: "abc" }) });
    expect(mocks.peta.mock.calls[1][0]).toEqual({ tahun: undefined });
  });

  it("tanpa satker aktif dan tanpa param → empty state, papan tidak dipanggil", async () => {
    mocks.peta.mockResolvedValue(okv(petaHasil({ satkerAktif: null })));
    const html = await renderPage(PenempatanPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Belum ada satuan kerja");
    expect(mocks.papan).not.toHaveBeenCalled();
  });

  it("error domain dari papan tidak ditelan", async () => {
    mocks.papan.mockResolvedValue({ ok: false, error: new Error("papan gagal") });
    await expect(renderPage(PenempatanPage, { searchParams: searchParamsOf() })).rejects.toThrow(
      "papan gagal",
    );
  });
});

describe("ProyeksiPage", () => {
  it("guard memakai peran dashboard (KEPALA ikut, PEGAWAI tidak)", async () => {
    await renderPage(ProyeksiPage, { searchParams: searchParamsOf() });
    const roles = mocks.requireScopedPage.mock.calls[0][0] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "KEPALA"]));
    expect(roles).not.toContain("PEGAWAI");
  });

  it("scope KEPALA kosong → empty state eksplisit, use case tidak dipanggil", async () => {
    mocks.requireScopedPage.mockResolvedValue({
      session: { user: { id: "u-1", role: "KEPALA" } },
      scope: [],
    });
    const html = await renderPage(ProyeksiPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Belum ada data dalam lingkup Anda");
    expect(mocks.proyeksi).not.toHaveBeenCalled();
  });

  it("scope KEPALA diteruskan sebagai satkerIds; scope null → undefined; satkerId dari query dipangkas", async () => {
    mocks.requireScopedPage.mockResolvedValue({
      session: { user: { id: "u-1", role: "KEPALA" } },
      scope: ["s-1"],
    });
    await renderPage(ProyeksiPage, { searchParams: searchParamsOf({ satkerId: " s-2 " }) });
    expect(mocks.proyeksi).toHaveBeenCalledWith({ satkerId: "s-2", satkerIds: ["s-1"] });

    mocks.requireScopedPage.mockResolvedValue({
      session: { user: { id: "u-1", role: "ADMIN" } },
      scope: null,
    });
    await renderPage(ProyeksiPage, { searchParams: searchParamsOf() });
    expect(mocks.proyeksi.mock.calls[1][0]).toEqual({ satkerId: undefined, satkerIds: undefined });
  });

  it("satker aktif dikenal → nama satker di deskripsi; matriks dirender", async () => {
    const html = await renderPage(ProyeksiPage, { searchParams: searchParamsOf() });
    expect(html).toContain("BPS Provinsi Kaltara · tahun 2026, 2027 ·");
    expect(html).toContain("[matrix]");
  });

  it("satker aktif tidak dikenal → deskripsi generik", async () => {
    mocks.proyeksi.mockResolvedValue(
      okv({
        tahunBerjalan: 2026,
        tahunKolom: [2026],
        satkerOptions: [{ id: "s-1", nama: "BPS Provinsi Kaltara", kode: "6500", totalKebutuhan: 1, totalAktual: 1 }],
        satkerAktif: "s-x",
        satker: [proyeksiSatker()],
        rencanaDiabaikan: [],
      }),
    );
    const html = await renderPage(ProyeksiPage, { searchParams: searchParamsOf() });
    expect(html).toContain("kebutuhan vs ketersediaan pegawai, rencana di-overlay");
    expect(html).not.toContain("BPS Provinsi Kaltara · tahun");
  });

  it("tanpa satker / tanpa kolom tahun → empty state", async () => {
    mocks.proyeksi.mockResolvedValue(
      okv({
        tahunBerjalan: 2026,
        tahunKolom: [],
        satkerOptions: [],
        satkerAktif: null,
        satker: [],
        rencanaDiabaikan: [],
      }),
    );
    const html = await renderPage(ProyeksiPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Belum ada data proyeksi");
    expect(html).not.toContain("[matrix]");
  });

  it("rencana diabaikan: label jenis lengkap, label tanpa data, dan alasan per item", async () => {
    mocks.proyeksi.mockResolvedValue(
      okv({
        tahunBerjalan: 2026,
        tahunKolom: [2026],
        satkerOptions: [],
        satkerAktif: "s-1",
        satker: [proyeksiSatker()],
        rencanaDiabaikan: [
          {
            rencanaId: "r-1",
            alasan: "pegawai_tidak_ditemukan",
            jenis: "PROMOSI",
            tahun: 2027,
            pegawaiNama: "Budi Santoso",
            jabatanNama: "Statistisi Madya",
          },
          {
            rencanaId: "r-2",
            alasan: "data_tidak_valid",
            jenis: null,
            tahun: null,
            pegawaiNama: null,
            jabatanNama: null,
          },
        ],
      }),
    );
    const html = await renderPage(ProyeksiPage, { searchParams: searchParamsOf() });
    expect(html).toContain("2 rencana diabaikan");
    expect(html).toContain("Promosi 2027 — Budi Santoso → Statistisi Madya");
    expect(html).toContain(
      "Pegawai tidak ditemukan di himpunan tahun ini (kemungkinan sudah pensiun, keluar, atau non-aktif)",
    );
    expect(html).toContain("Rencana tidak ditemukan");
    expect(html).toContain("Data rencana tidak valid");
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.proyeksi.mockResolvedValue({ ok: false, error: new Error("proyeksi gagal") });
    await expect(renderPage(ProyeksiPage, { searchParams: searchParamsOf() })).rejects.toThrow(
      "proyeksi gagal",
    );
  });
});
