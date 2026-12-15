/**
 * Halaman /saya (area PEGAWAI) dan /mutasi/pegawai[/id] (read HR): guard peran,
 * akun belum ditautkan, kartu usulan + gate siap-usul, profil, riwayat,
 * proyeksi PAK, dokumen, parsing query, 404 pegawai, tombol tulis hanya untuk
 * peran WRITE. Resolver di-mock; render SSR statis. Data pegawai sintetis.
 */

import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { paramsOf, renderPage, searchParamsOf } from "./helpers/render-page";

const mocks = hoisted(() => ({
  requirePageRole: vi.fn(),
  dataSaya: vi.fn(),
  pageData: vi.fn(),
  detailPegawai: vi.fn(),
  opsiSatker: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("@/shared/lib/authz", () => ({ requirePageRole: mocks.requirePageRole }));
vi.mock("next/navigation", () => ({ notFound: mocks.notFound }));
vi.mock("@/application/composition/saya", () => ({
  resolveGetDataSayaUseCase: () => ({ execute: mocks.dataSaya }),
}));
vi.mock("@/application/composition/mutasi", () => ({
  resolveGetProfilPegawaiPageDataUseCase: () => ({ execute: mocks.pageData }),
  resolveGetProfilPegawaiDetailUseCase: () => ({ execute: mocks.detailPegawai }),
}));
vi.mock("@/application/composition/pegawai", () => ({
  resolveOpsiSatkerUseCase: () => ({ execute: mocks.opsiSatker }),
}));
// Komponen klien (filter/form/dialog/aksi, submit API): bukan isi halaman server.
vi.mock("../src/app/(dashboard)/mutasi/pegawai/filter-bar", () => ({
  MutasiPegawaiFilterBar: ({ satkerOptions, summary }: { satkerOptions: { id: string }[]; summary?: string }) =>
    `[filter:${satkerOptions.length}] ${summary ?? ""}`,
}));
vi.mock("../src/app/(dashboard)/mutasi/pegawai/[id]/profil-form", () => ({
  ProfilPengembanganForm: ({
    pegawaiId,
    readOnly,
  }: {
    pegawaiId: string;
    readOnly: boolean;
  }) => `[profil:${pegawaiId}:${readOnly ? "ro" : "rw"}]`,
}));
vi.mock("../src/app/(dashboard)/mutasi/pegawai/[id]/score-forms", () => ({
  HitungMutasiDialog: ({ pegawaiId }: { pegawaiId: string }) => `[hitung-mutasi:${pegawaiId}]`,
  HitungTugasBelajarDialog: ({ pegawaiId }: { pegawaiId: string }) => `[hitung-tb:${pegawaiId}]`,
}));
vi.mock("../src/app/(dashboard)/mutasi/pegawai/[id]/score-actions", () => ({
  DeletePenilaianMutasiButton: ({ id }: { id: string }) => `[hapus-mutasi:${id}]`,
  DeletePenilaianTbButton: ({ id }: { id: string }) => `[hapus-tb:${id}]`,
}));
vi.mock("../src/presentation/components/layout/set-breadcrumb-label", () => ({
  SetBreadcrumbLabel: () => null,
}));

import SayaPage from "../src/app/(dashboard)/saya/page";
import MutasiPegawaiListPage from "../src/app/(dashboard)/mutasi/pegawai/page";
import MutasiPegawaiDetailPage from "../src/app/(dashboard)/mutasi/pegawai/[id]/page";
import { NAMA_BULAN } from "../src/shared/utils/pak";

const okv = <T>(value: T) => ({ ok: true as const, value });
const sesi = (role: string, pegawaiId: string | null = "pg-1") => ({
  user: { id: "u-1", role, pegawaiId },
});

const fmtDate = (d: Date | null | undefined) =>
  d === null || d === undefined
    ? "-"
    : new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(d);

const profilSaya = (over: Record<string, unknown> = {}) => ({
  namaLengkap: "Sari Dewi",
  nip: "198001012005011001",
  nipBps: "32050",
  jabatan: "Statistisi Ahli Pertama",
  unitKerjaNama: "BPS Kota Tarakan",
  golongan: "III/b",
  golonganKode: "III/b",
  jenjangNama: "Ahli Pertama",
  statusKepegawaian: "PEGAWAI NEGERI SIPIL",
  status: "AKTIF",
  tempatLahir: "Tarakan",
  tanggalLahir: new Date("1985-01-15T00:00:00Z"),
  jenisKelamin: "Perempuan",
  agama: "Islam",
  pendidikanTerakhir: "S1 Statistika",
  tmtCpns: new Date("2010-03-01T00:00:00Z"),
  tmtGolongan: new Date("2024-04-01T00:00:00Z"),
  tmtJabatan: new Date("2023-10-01T00:00:00Z"),
  tanggalMasuk: null,
  ...over,
});

const riwayat = (over: Record<string, unknown> = {}) => ({
  id: "rj-1",
  jabatan: "Statistisi Ahli Pertama",
  unitKerjaNama: "BPS Kota Tarakan",
  tglMulai: new Date("2023-10-01T00:00:00Z"),
  tglSelesai: null,
  ...over,
});

const dataSayaLengkap = (over: Record<string, unknown> = {}) => ({
  pegawai: profilSaya(),
  riwayatJabatan: { rows: [riwayat()], total: 1 },
  dokumen: [{ id: "dok-1", nama: "SK CPNS", jenis: "SK", fileUrl: "/dok/sk-cpns.pdf" }],
  penetapan: {
    rows: [
      {
        id: "pak-1",
        tanggalPak: new Date("2024-03-31T00:00:00Z"),
        golonganKode: "III/a",
        nilaiPakLama: 12.5,
        nilaiAkIntegrasi: 12.75,
      },
    ],
    total: 1,
  },
  usulanTerbaru: null,
  proyeksi: null,
  ...over,
});

const detailPegawaiData = (over: Record<string, unknown> = {}) => ({
  pegawai: {
    id: "pg-1",
    namaLengkap: "Sari Dewi",
    jabatan: "Statistisi Ahli Pertama",
    jenisJabatan: "KEAHLIAN",
    unitKerjaNama: "BPS Kota Tarakan",
    jenjangNama: "Ahli Pertama",
    profil: {
      statusPasangan: "BEDA_INSTANSI",
      statusOrangTua: null,
      pengalamanKetuaTim: true,
      pengelolaAnggaran: false,
      agenPerubahan: "CA",
      statusIst: "PROVINSI",
      statusTbIb: "TB",
    },
  },
  mutasi: {
    rows: [
      { id: "pm-1", periode: "2026-S1", keterangan: "Anak satker", totalPoin: 90 },
      { id: "pm-2", periode: "2026-S2", keterangan: null, totalPoin: 80 },
    ],
    total: 2,
  },
  tugasBelajar: { rows: [], total: 0 },
  options: {
    pasangan: ["BEDA_INSTANSI"],
    orangTua: [],
    agenPerubahan: ["CA"],
    ist: ["PROVINSI"],
  },
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePageRole.mockResolvedValue(sesi("PEGAWAI"));
  mocks.dataSaya.mockResolvedValue(okv(dataSayaLengkap()));
  mocks.pageData.mockResolvedValue(
    okv({
      rows: [
        {
          id: "pg-1",
          namaLengkap: "Sari Dewi",
          nip: "198001012005011001",
          unitKerjaNama: "BPS Kota Tarakan",
          jenjangNama: "Ahli Pertama",
          punyaProfil: true,
          jumlahPenilaianMutasi: 2,
          jumlahPenilaianTb: 1,
        },
        {
          id: "pg-2",
          namaLengkap: "Budi Santoso",
          nip: "198501012010011002",
          unitKerjaNama: "BPS Kab. Bulungan",
          jenjangNama: null,
          punyaProfil: false,
          jumlahPenilaianMutasi: 0,
          jumlahPenilaianTb: 0,
        },
      ],
      total: 2,
      totalProfil: 5,
      totalPegawai: 20,
    }),
  );
  mocks.detailPegawai.mockResolvedValue(okv(detailPegawaiData()));
  mocks.opsiSatker.mockResolvedValue(
    okv({
      satker: [
        { id: "s-1", nama: "BPS Kota Tarakan" },
        { id: "s-2", nama: "BPS Kab. Bulungan" },
      ],
    }),
  );
});

describe("DataSayaPage", () => {
  it("guard hanya PEGAWAI (area employee-facing)", async () => {
    await renderPage(SayaPage, { searchParams: searchParamsOf() });
    expect(mocks.requirePageRole.mock.calls[0][0]).toEqual(["PEGAWAI"]);
  });

  it("akun belum ditautkan (tanpa pegawaiId) → pesan khusus, use case tidak dipanggil", async () => {
    mocks.requirePageRole.mockResolvedValue(sesi("PEGAWAI", null));
    const html = await renderPage(SayaPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Akun belum ditautkan");
    expect(mocks.dataSaya).not.toHaveBeenCalled();
  });

  it("pegawai tidak ditemukan → pesan khusus", async () => {
    mocks.dataSaya.mockResolvedValue(okv(dataSayaLengkap({ pegawai: null })));
    const html = await renderPage(SayaPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Data pegawai tidak ditemukan.");
  });

  it("profil: semua kolom dirender, tanggal berformat id-ID, nilai kosong → '-'", async () => {
    mocks.dataSaya.mockResolvedValue(
      okv(
        dataSayaLengkap({
          pegawai: profilSaya({ golonganKode: null, nipBps: null, statusKepegawaian: null }),
        }),
      ),
    );
    const html = await renderPage(SayaPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Sari Dewi");
    expect(html).toContain("198001012005011001");
    expect(html).toContain("Statistisi Ahli Pertama");
    expect(html).toContain("BPS Kota Tarakan");
    expect(html).toContain("III/b");
    expect(html).toContain("Ahli Pertama");
    expect(html).toContain("Aktif".toUpperCase()); // status: STATUS dari enum
    expect(html).toContain(fmtDate(new Date("1985-01-15T00:00:00Z")));
    expect(html).toContain(fmtDate(null));
    expect(mocks.dataSaya).toHaveBeenCalledWith(
      expect.objectContaining({ pegawaiId: "pg-1", riwayatSkip: 0, penetapanSkip: 0 }),
    );
  });

  it("tanpa usulan → pesan belum ada usulan", async () => {
    const html = await renderPage(SayaPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Belum ada usulan kenaikan pangkat yang diajukan untuk Anda.");
  });

  it("usulan SIAP_VERIFIKASI dengan semua gate lolos → badge + periode, tanpa peringatan gate", async () => {
    mocks.dataSaya.mockResolvedValue(
      okv(
        dataSayaLengkap({
          usulanTerbaru: {
            statusUsulan: "SIAP_VERIFIKASI",
            statusAk: true,
            golonganAwalId: "gol-a",
            golonganTujuanId: "gol-b",
            statusDokumen: "LENGKAP",
            statusUjiKompetensi: "TIDAK_PERLU",
            periodeId: "pr-1",
            periodeNamaSnapshot: "2026 Tahap 1",
            catatanVerifikator: null,
          },
        }),
      ),
    );
    const html = await renderPage(SayaPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Siap Verifikasi");
    expect(html).toContain("Periode 2026 Tahap 1");
    expect(html).not.toContain("Belum siap diusulkan.");
  });

  it("usulan DRAFT dengan AK belum terpenuhi → peringatan gate", async () => {
    mocks.dataSaya.mockResolvedValue(
      okv(
        dataSayaLengkap({
          usulanTerbaru: {
            statusUsulan: "DRAFT",
            statusAk: false,
            golonganAwalId: "gol-a",
            golonganTujuanId: "gol-b",
            statusDokumen: "LENGKAP",
            statusUjiKompetensi: "TIDAK_PERLU",
            periodeId: "pr-1",
            periodeNamaSnapshot: null,
            catatanVerifikator: null,
          },
        }),
      ),
    );
    const html = await renderPage(SayaPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Draft");
    expect(html).toContain("Belum siap diusulkan.");
    expect(html).toContain("Angka Kredit belum memenuhi syarat kenaikan pangkat.");
  });

  it("usulan DITOLAK dengan catatan verifikator → catatan tampil; tanpa snapshot periode", async () => {
    mocks.dataSaya.mockResolvedValue(
      okv(
        dataSayaLengkap({
          usulanTerbaru: {
            statusUsulan: "DITOLAK",
            statusAk: true,
            golonganAwalId: "gol-a",
            golonganTujuanId: "gol-b",
            statusDokumen: "LENGKAP",
            statusUjiKompetensi: "TIDAK_PERLU",
            periodeId: "pr-1",
            periodeNamaSnapshot: null,
            catatanVerifikator: "Lengkapi dokumen ijazah.",
          },
        }),
      ),
    );
    const html = await renderPage(SayaPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Ditolak");
    expect(html).toContain("Catatan verifikator:");
    expect(html).toContain("Lengkapi dokumen ijazah.");
    expect(html).not.toContain("Belum siap diusulkan.");
  });

  it("riwayat jabatan terisi: masa berjalan → 'Sekarang'; tanggal diformat; riwayat kosong → pesan", async () => {
    mocks.dataSaya.mockResolvedValue(
      okv(
        dataSayaLengkap({
          riwayatJabatan: {
            rows: [riwayat(), riwayat({ id: "rj-2", tglSelesai: new Date("2023-09-30T00:00:00Z") })],
            total: 2,
          },
        }),
      ),
    );
    const html = await renderPage(SayaPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Statistisi Ahli Pertama");
    expect(html).toContain("Sekarang");
    expect(html).toContain(fmtDate(new Date("2023-09-30T00:00:00Z")));
    expect(html).not.toContain("Belum ada riwayat jabatan.");

    mocks.dataSaya.mockResolvedValue(okv(dataSayaLengkap({ riwayatJabatan: { rows: [], total: 0 } })));
    const kosong = await renderPage(SayaPage, { searchParams: searchParamsOf() });
    expect(kosong).toContain("Belum ada riwayat jabatan.");
  });

  it("penetapan PAK terisi: nilai 2 desimal, golongan kosong → '-'; banyak halaman → tautan; kosong → pesan", async () => {
    const html = await renderPage(SayaPage, { searchParams: searchParamsOf() });
    expect(html).toContain("12.50");
    expect(html).toContain("12.75");
    expect(html).toContain("III/a");
    expect(html).not.toContain("Belum ada penetapan PAK.");

    mocks.dataSaya.mockResolvedValue(
      okv(dataSayaLengkap({ penetapan: { rows: [], total: 12 } })),
    );
    const banyak = await renderPage(SayaPage, { searchParams: searchParamsOf() });
    expect(banyak).toContain("penetapanPage=2");

    mocks.dataSaya.mockResolvedValue(okv(dataSayaLengkap({ penetapan: { rows: [], total: 0 } })));
    const kosong = await renderPage(SayaPage, { searchParams: searchParamsOf() });
    expect(kosong).toContain("Belum ada penetapan PAK.");
  });

  it("proyeksi lengkap → kartu KPI dengan nilai + estimasi bulan; tanpa proyeksi → kartu disembunyikan", async () => {
    mocks.dataSaya.mockResolvedValue(
      okv(
        dataSayaLengkap({
          proyeksi: {
            lengkap: true,
            nilaiPakAwal: 100,
            pakAkhirTahun: 150,
            bulanKenaikanPangkat: 7,
          },
        }),
      ),
    );
    const html = await renderPage(SayaPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Proyeksi Angka Kredit");
    expect(html).toContain("100.00");
    expect(html).toContain("50.00");
    expect(html).toContain("150.00");
    expect(html).toContain(NAMA_BULAN[7]);

    mocks.dataSaya.mockResolvedValue(
      okv(dataSayaLengkap({ proyeksi: { lengkap: false, nilaiPakAwal: null, pakAkhirTahun: null, bulanKenaikanPangkat: null } })),
    );
    const tanpaKartu = await renderPage(SayaPage, { searchParams: searchParamsOf() });
    expect(tanpaKartu).not.toContain("Proyeksi Angka Kredit");
  });

  it("dokumen terisi → nama, jenis, tautan lihat; kosong → pesan", async () => {
    const html = await renderPage(SayaPage, { searchParams: searchParamsOf() });
    expect(html).toContain("SK CPNS");
    expect(html).toContain('href="/dok/sk-cpns.pdf"');
    expect(html).toContain("Lihat");
    expect(html).not.toContain("Belum ada dokumen kepegawaian.");

    mocks.dataSaya.mockResolvedValue(okv(dataSayaLengkap({ dokumen: [] })));
    const kosong = await renderPage(SayaPage, { searchParams: searchParamsOf() });
    expect(kosong).toContain("Belum ada dokumen kepegawaian.");
  });

  it("halaman riwayat/penetapan dari query dipakai untuk skip; tautan halaman membawa parameter lain", async () => {
    mocks.dataSaya.mockResolvedValue(
      okv(
        dataSayaLengkap({
          riwayatJabatan: { rows: [riwayat()], total: 11 },
        }),
      ),
    );
    const html = await renderPage(SayaPage, {
      searchParams: searchParamsOf({ riwayatPage: "2", penetapanPage: "-5" }),
    });
    expect(mocks.dataSaya).toHaveBeenCalledWith(
      expect.objectContaining({ riwayatSkip: 10, penetapanSkip: 0 }),
    );
    expect(html).toContain("riwayatPage=2");
    expect(html).toContain("penetapanPage=1");

    await renderPage(SayaPage, { searchParams: searchParamsOf({ riwayatPage: "abc" }) });
    expect(mocks.dataSaya.mock.calls[1][0]).toMatchObject({ riwayatSkip: 0 });
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.dataSaya.mockResolvedValue({ ok: false, error: new Error("gagal baca data saya") });
    await expect(renderPage(SayaPage, { searchParams: searchParamsOf() })).rejects.toThrow(
      "gagal baca data saya",
    );
  });
});

describe("MutasiPegawaiListPage", () => {
  it("guard hanya peran read HR (SUPER_ADMIN/ADMIN) — PEGAWAI/KEPALA tidak termasuk", async () => {
    await renderPage(MutasiPegawaiListPage, { searchParams: searchParamsOf() });
    const roles = mocks.requirePageRole.mock.calls[0][0] as string[];
    expect(roles).toEqual(["SUPER_ADMIN", "ADMIN"]);
  });

  it("pencarian dipangkas; kosong/spasi/array tidak menembus; satker diteruskan", async () => {
    await renderPage(MutasiPegawaiListPage, {
      searchParams: searchParamsOf({ search: "  sari  ", satkerId: "s-1" }),
    });
    expect(mocks.pageData).toHaveBeenCalledWith(
      expect.objectContaining({ search: "sari", satkerId: "s-1", page: 1, pageSize: 20 }),
    );
    await renderPage(MutasiPegawaiListPage, {
      searchParams: searchParamsOf({ search: "   ", page: ["3", "4"] }),
    });
    expect(mocks.pageData.mock.calls[1][0]).toEqual({ page: 1, pageSize: 20 });
  });

  it("page dari query: '-3'/'abc' → 1; '2' → 2", async () => {
    await renderPage(MutasiPegawaiListPage, { searchParams: searchParamsOf({ page: "-3" }) });
    expect(mocks.pageData.mock.calls[0][0]).toMatchObject({ page: 1 });
    await renderPage(MutasiPegawaiListPage, { searchParams: searchParamsOf({ page: "abc" }) });
    expect(mocks.pageData.mock.calls[1][0]).toMatchObject({ page: 1 });
    await renderPage(MutasiPegawaiListPage, { searchParams: searchParamsOf({ page: "2" }) });
    expect(mocks.pageData.mock.calls[2][0]).toMatchObject({ page: 2 });
  });

  it("baris pegawai: tautan detail, jenjang kosong → '-', badge profil terisi/belum, jumlah penilaian", async () => {
    const html = await renderPage(MutasiPegawaiListPage, { searchParams: searchParamsOf() });
    expect(html).toContain("[filter:2] 2 pegawai");
    expect(html).toContain('href="/mutasi/pegawai/pg-1"');
    expect(html).toContain("Sari Dewi");
    expect(html).toContain("Budi Santoso");
    expect(html).toContain("Ahli Pertama");
    expect(html).toContain("Sudah diisi");
    expect(html).toContain("Belum");
    expect(html).toContain("Lihat detail Sari Dewi");
    expect(html).toContain("[filter:2]");
  });

  it("ringkasan: persentase profil terisi dan sisa belum berprofil", async () => {
    const html = await renderPage(MutasiPegawaiListPage, { searchParams: searchParamsOf() });
    expect(html).toContain("5 (25%)");
    expect(html).toContain("15"); // 20 - 5
  });

  it("total pegawai nol → persen 0 tanpa pembagian", async () => {
    mocks.pageData.mockResolvedValue(
      okv({ rows: [], total: 0, totalProfil: 0, totalPegawai: 0 }),
    );
    const html = await renderPage(MutasiPegawaiListPage, { searchParams: searchParamsOf() });
    expect(html).toContain("0 (0%)");
    expect(html).toContain("Tidak ada pegawai yang cocok");
  });

  it("banyak halaman → tautan halaman membawa filter", async () => {
    mocks.pageData.mockResolvedValue(
      okv({ rows: [], total: 25, totalProfil: 5, totalPegawai: 20 }),
    );
    const html = await renderPage(MutasiPegawaiListPage, {
      searchParams: searchParamsOf({ search: "sari", satkerId: "s-1" }),
    });
    expect(html).toContain("search=sari&amp;satkerId=s-1&amp;page=2");
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.pageData.mockResolvedValue({ ok: false, error: new Error("gagal baca halaman mutasi") });
    await expect(
      renderPage(MutasiPegawaiListPage, { searchParams: searchParamsOf() }),
    ).rejects.toThrow("gagal baca halaman mutasi");
  });
});

describe("MutasiPegawaiDetailPage", () => {
  const props = () => ({
    params: paramsOf({ id: "pg-1" }),
    searchParams: searchParamsOf(),
  });

  it("guard hanya peran read HR (SUPER_ADMIN/ADMIN)", async () => {
    await renderPage(MutasiPegawaiDetailPage, props());
    const roles = mocks.requirePageRole.mock.calls[0][0] as string[];
    expect(roles).toEqual(["SUPER_ADMIN", "ADMIN"]);
  });

  it("pegawai tidak ada → 404", async () => {
    mocks.detailPegawai.mockResolvedValue(okv(detailPegawaiData({ pegawai: null })));
    await expect(renderPage(MutasiPegawaiDetailPage, props())).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mocks.notFound).toHaveBeenCalledTimes(1);
  });

  it("skip halaman dari query dipakai (page '2' → skip 10; 'abc' → 1)", async () => {
    await renderPage(MutasiPegawaiDetailPage, {
      params: paramsOf({ id: "pg-1" }),
      searchParams: searchParamsOf({ mutasiPage: "2", tbPage: "abc" }),
    });
    expect(mocks.detailPegawai).toHaveBeenCalledWith({
      pegawaiId: "pg-1",
      mutasiSkip: 10,
      mutasiTake: 10,
      tbSkip: 0,
      tbTake: 10,
    });
  });

  it("ADMIN (writable): form profil rw, dialog hitung, tombol hapus per baris, tabel terisi", async () => {
    mocks.requirePageRole.mockResolvedValue(sesi("ADMIN"));
    const html = await renderPage(MutasiPegawaiDetailPage, props());
    expect(html).toContain("Sari Dewi");
    expect(html).toContain("BPS Kota Tarakan");
    expect(html).toContain("Ahli Pertama");
    expect(html).toContain("[profil:pg-1:rw]");
    expect(html).toContain("2026-S1");
    expect(html).toContain("Anak satker");
    expect(html).toContain(">-<"); // keterangan null
    expect(html).toContain("90");
    expect(html).toContain("[hitung-mutasi:pg-1]");
    expect(html).toContain("[hapus-mutasi:pm-1]");
    expect(html).toContain("[hapus-mutasi:pm-2]");
    expect(html).toContain("Belum ada penilaian tugas belajar");
    expect(html).toContain("[hitung-tb:pg-1]");
  });

  it("peran non-write: form read-only, tanpa dialog hitung/tombol hapus, aksi empty state kosong", async () => {
    mocks.requirePageRole.mockResolvedValue(sesi("KEPALA")); // guard dimock; uji cabang canWrite
    mocks.detailPegawai.mockResolvedValue(
      okv(detailPegawaiData({ mutasi: { rows: [], total: 0 } })),
    );
    const html = await renderPage(MutasiPegawaiDetailPage, props());
    expect(html).toContain("[profil:pg-1:ro]");
    expect(html).not.toContain("[hitung-mutasi");
    expect(html).not.toContain("[hitung-tb");
    expect(html).not.toContain("[hapus-mutasi");
    expect(html).not.toContain("[hapus-tb");
    expect(html).toContain("Belum ada penilaian mutasi");
  });

  it("profil pengembangan kosong → defaults null/false tetap dievaluasi; jenjang kosong → tanpa badge", async () => {
    mocks.requirePageRole.mockResolvedValue(sesi("ADMIN"));
    mocks.detailPegawai.mockResolvedValue(
      okv(
        detailPegawaiData({
          pegawai: {
            ...detailPegawaiData().pegawai,
            jenjangNama: null,
            profil: null,
          },
        }),
      ),
    );
    const html = await renderPage(MutasiPegawaiDetailPage, props());
    expect(html).toContain("Sari Dewi");
    expect(html).toContain("[profil:pg-1:rw]");
  });

  it("banyak halaman penilaian → tautan halaman membawa parameter lain", async () => {
    mocks.detailPegawai.mockResolvedValue(
      okv(detailPegawaiData({ mutasi: { rows: [], total: 12 } })),
    );
    const html = await renderPage(MutasiPegawaiDetailPage, props());
    expect(html).toContain("mutasiPage=2");
    expect(html).toContain("tbPage=1");
  });

  it("penilaian tugas belajar terisi: baris tabel + tombol hapus; banyak halaman → tautan tbPage", async () => {
    mocks.requirePageRole.mockResolvedValue(sesi("ADMIN"));
    mocks.detailPegawai.mockResolvedValue(
      okv(
        detailPegawaiData({
          tugasBelajar: {
            rows: [
              { id: "tb-1", periode: "2026-S1", keterangan: "CA nasional", totalPoin: 75 },
              { id: "tb-2", periode: "2026-S2", keterangan: null, totalPoin: 70 },
            ],
            total: 12,
          },
        }),
      ),
    );
    const html = await renderPage(MutasiPegawaiDetailPage, props());
    expect(html).toContain("CA nasional");
    expect(html).toContain("75");
    expect(html).toContain("[hapus-tb:tb-1]");
    expect(html).toContain("[hapus-tb:tb-2]");
    expect(html).toContain("tbPage=2");
    expect(html).not.toContain("Belum ada penilaian tugas belajar");
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.detailPegawai.mockResolvedValue({ ok: false, error: new Error("gagal baca detail") });
    await expect(renderPage(MutasiPegawaiDetailPage, props())).rejects.toThrow("gagal baca detail");
  });
});
