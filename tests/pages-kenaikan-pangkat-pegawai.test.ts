/**
 * Halaman /kenaikan-pangkat/pegawai (daftar), /pegawai/[id] (detail), dan
 * /pegawai/[id]/simulasi: guard peran HR, parsing searchParams, canWrite untuk
 * aksi tulis, 404 pegawai tak ada, proyeksi AKTUAL vs ASUMSI vs tidak lengkap,
 * usulan & AK bulanan, pemetaan props simulasi. Resolver di-mock; SSR.
 */

import { createElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { paramsOf, renderPage, searchParamsOf } from "./helpers/render-page";

const mocks = hoisted(() => ({
  requirePageRole: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  pageData: vi.fn(),
  opsiSatker: vi.fn(),
  profil: vi.fn(),
  simulasi: vi.fn(),
  skenarioProps: [] as Array<Record<string, unknown>>,
}));

vi.mock("@/shared/lib/authz", () => ({ requirePageRole: mocks.requirePageRole }));
vi.mock("next/navigation", () => ({ notFound: mocks.notFound }));
vi.mock("@/application/composition/pak", () => ({
  resolveGetPakPegawaiPageDataUseCase: () => ({ execute: mocks.pageData }),
  resolveProfilKenaikanPangkatUseCase: () => ({ execute: mocks.profil }),
  resolveGetSimulasiSkenarioDataUseCase: () => ({ execute: mocks.simulasi }),
}));
vi.mock("@/application/composition/pegawai", () => ({
  resolveOpsiSatkerUseCase: () => ({ execute: mocks.opsiSatker }),
}));
// Komponen klien (form/dialog/aksi/tabs) di-stub; props penti direkam.
vi.mock("../src/app/(dashboard)/kenaikan-pangkat/pegawai/filter-bar", () => ({
  PakPegawaiFilterBar: (p: { satkerOptions: Array<{ id: string }>; summary?: string }) =>
    `[filter:${p.satkerOptions.map((s) => s.id).join(",")}] ${p.summary ?? ""}`,
}));
vi.mock("../src/app/(dashboard)/kenaikan-pangkat/pegawai/[id]/detail-tabs", () => {
  return {
    DetailTabs: (p: { ringkasan: ReactNode; capaianAk: ReactNode; usulanSimulasi: ReactNode }) =>
      createElement("div", null, p.ringkasan, p.capaianAk, p.usulanSimulasi),
  };
});
vi.mock("../src/app/(dashboard)/kenaikan-pangkat/pegawai/[id]/penetapan-pak-form", () => ({
  PenetapanPakSheet: () => "[dialog-pak]",
}));
vi.mock("../src/app/(dashboard)/kenaikan-pangkat/pegawai/[id]/ak-bulanan-form", () => ({
  AkBulananSheet: () => "[dialog-ak]",
}));
vi.mock("../src/app/(dashboard)/kenaikan-pangkat/pegawai/[id]/pak-actions", () => ({
  DeletePenetapanButton: (p: { penetapanId: string }) => `[del-pak:${p.penetapanId}]`,
  DeleteAkBulananButton: (p: { akBulananId: string }) => `[del-ak:${p.akBulananId}]`,
}));
vi.mock("../src/app/(dashboard)/kenaikan-pangkat/usulan/usulan-actions", () => ({
  BuatUsulanSheet: () => "[buat-usulan]",
  EditUsulanSheet: () => "[edit-usulan]",
  UbahStatusDialog: (p: { transitions: Array<{ value: string }> }) =>
    `[ubah:${p.transitions.map((t) => t.value).join("|")}]`,
  DeleteUsulanButton: (p: { id: string }) => `[hapus-usulan:${p.id}]`,
}));
vi.mock("../src/app/(dashboard)/kenaikan-pangkat/pegawai/[id]/simulasi/skenario-simulasi", () => ({
  SkenarioSimulasi: (p: Record<string, unknown>) => {
    mocks.skenarioProps.push(p);
    return "[skenario]";
  },
}));
vi.mock("@/presentation/components/app/detail-hero", () => ({
  // Tombol aksi header (Buka Simulasi) ikut dirender.
  DetailHero: (p: { title: string; subtitle?: string; actions?: ReactNode }) =>
    createElement("div", null, `[hero:${p.title}|${p.subtitle ?? ""}]`, p.actions),
}));
vi.mock("@/presentation/components/app/term-abbr", () => ({
  TermAbbr: ({ term }: { term: string }) => `[abbr:${term}]`,
}));
vi.mock("@/presentation/components/layout/set-breadcrumb-label", () => ({
  SetBreadcrumbLabel: ({ label }: { label: string }) => `[crumb:${label}]`,
}));
vi.mock("@/presentation/components/ui/badge-tooltip", () => {
  return {
    BadgeTooltip: (p: { children: ReactNode; content: string }) =>
      createElement("span", { title: p.content }, p.children),
  };
});

import PakPegawaiListPage from "../src/app/(dashboard)/kenaikan-pangkat/pegawai/page";
import PakPegawaiDetailPage from "../src/app/(dashboard)/kenaikan-pangkat/pegawai/[id]/page";
import SimulasiSkenarioPage from "../src/app/(dashboard)/kenaikan-pangkat/pegawai/[id]/simulasi/page";

const okv = <T>(value: T) => ({ ok: true as const, value });
const TAHUN = new Date().getFullYear();

const pegawaiHeader = (over: Record<string, unknown> = {}) => ({
  id: "pg-1",
  namaLengkap: "Sari Dewi",
  nip: "197001012000032001",
  jabatan: "Statistisi Ahli Pertama",
  jenisJabatan: "FUNGSIONAL",
  unitKerja: { name: "BPS Provinsi Kaltara" },
  jenjangJabatan: { nama: "Ahli Pertama" },
  golonganRef: { kode: "III/b" },
  ...over,
});

const proyeksiAktual = (over: Record<string, unknown> = {}) => ({
  pegawaiId: "pg-1",
  namaLengkap: "Sari Dewi",
  tahun: TAHUN,
  mode: "AKTUAL",
  lengkap: true,
  keterangan: [],
  missingData: [],
  jenjangNama: "Ahli Pertama",
  golonganKode: "III/b",
  predikatSkp: "Baik",
  koefisienTahunan: 5.75,
  pengali: 1,
  nilaiPakAwal: 12.5,
  batasAtas: 25,
  akSatuTahun: null,
  akSatuBulan: null,
  proyeksi: [
    { bulan: 1, nilaiPak: 12.95, ak: 0.45, sumber: "AKTUAL" },
    { bulan: 2, nilaiPak: 13.43, ak: 0.48, sumber: "PROYEKSI_BAIK" },
    { bulan: 5, nilaiPak: 14.9 },
  ],
  pakAkhirTahun: 18.1,
  bulanKenaikanPangkat: 5,
  eligibleAtStart: false,
  actualMonths: 1,
  forecastMonths: 2,
  periodeUsulanTerdekat: {
    id: "pr-1",
    nama: "Periode April",
    tahun: TAHUN + 1,
    bulan: 4,
    tanggalEfektif: new Date(`${TAHUN + 1}-04-01T00:00:00Z`),
  },
  ...over,
});

const usulanRow = (over: Record<string, unknown> = {}) => ({
  id: "u-1",
  periodeId: "pr-1",
  golonganAwalId: "g-1",
  golonganTujuanId: "g-2",
  akSaatUsul: 150,
  statusAk: true,
  statusDokumen: "BELUM_LENGKAP",
  statusUjiKompetensi: "TIDAK_PERLU",
  statusUsulan: "SIAP_USUL",
  catatanVerifikator: "Lengkapi SKP",
  createdAt: new Date("2026-02-06T00:00:00Z"),
  golonganAwal: { kode: "III/b" },
  golonganTujuan: { kode: "III/c" },
  periode: { nama: "Periode April" },
  allowedTransitions: ["DIUSULKAN"],
  ...over,
});

const profilValue = (over: Record<string, unknown> = {}) => ({
  pegawai: pegawaiHeader(),
  penetapan: [
    {
      id: "pt-1",
      tanggalPak: new Date("2026-01-15T00:00:00Z"),
      golongan: { kode: "III/b" },
      nilaiPakAwal: 12.5,
      targetAkSnapshot: 25,
      basisAk: "KONVERSI",
      sumberData: "MANUAL",
      sourceRow: null,
      bahanDinilai: "BAP 2025",
    },
    {
      id: "pt-2",
      tanggalPak: new Date("2025-06-01T00:00:00Z"),
      golongan: null,
      nilaiPakAwal: 8.25,
      targetAkSnapshot: null,
      basisAk: "ABSOLUT",
      sumberData: "EXCEL_IMPORT",
      sourceRow: 12,
      bahanDinilai: null,
    },
  ],
  totalPenetapan: 2,
  pageSize: 10,
  akBulanan: [
    { id: "ak-1", bulan: 1, sumberAk: "SKP", akManual: null, akFinal: 0.45, predikatSkp: { nama: "Baik" } },
    { id: "ak-2", bulan: 2, sumberAk: "MANUAL", akManual: 2.5, akFinal: 2.5, predikatSkp: null },
  ],
  riwayatAk: [
    { id: "r-1", entity: "AkBulanan", entityId: "abcdef123456", action: "DELETE", occurredAt: new Date("2026-05-02T03:04:00Z") },
    { id: "r-2", entity: "AkBulanan", entityId: "ghijkl789012", action: "CREATE", occurredAt: new Date("2026-05-01T03:04:00Z") },
  ],
  golonganOptions: [
    { id: "g-1", kode: "III/b" },
    { id: "g-2", kode: "III/c" },
  ],
  predikatOptions: [
    { id: "pred-1", nama: "Baik" },
    { id: "pred-2", nama: "Sangat Baik" },
  ],
  periodeAktif: [{ id: "pr-1", nama: "Periode April" }],
  proyeksi: proyeksiAktual(),
  usulanList: [usulanRow()],
  tahun: TAHUN,
  asumsiPredikatId: undefined,
  pilihanTahun: [TAHUN - 1, TAHUN, TAHUN + 1],
  needsPak: false,
  needsAk: false,
  ...over,
});

const simulasiData = (over: Record<string, unknown> = {}) => ({
  header: pegawaiHeader(),
  anchor: {
    id: "pg-1",
    namaLengkap: "Sari Dewi",
    nip: "197001012000032001",
    jabatan: "Statistisi Ahli Pertama",
    jenisJabatan: "FUNGSIONAL",
    jenjangJabatan: { nama: "Ahli Pertama", koefisienTahunan: 5.75 },
    golonganRef: { kode: "III/c", batasAtas: 50 },
  },
  penetapanTerbaru: {
    id: "pt-1",
    nilaiAkKumulatif: 12.5,
    nilaiPakLama: 0,
    nilaiAkIntegrasi: 0,
    targetAkSnapshot: null,
    koefisienTahunanSnapshot: null,
    golonganKodeSnapshot: null,
    jenjangNamaSnapshot: null,
    tanggalPak: new Date("2026-01-15T00:00:00Z"),
    periodeAkhir: new Date("2025-12-31T00:00:00Z"),
    basisAk: "ABSOLUT",
    sumberData: "MANUAL",
    sourceRow: null,
    bahanDinilai: null,
    golongan: { kode: "III/b", batasAtas: 25 },
  },
  predikat: [
    { id: "pred-1", nama: "Baik", pengali: 1 },
    { id: "pred-2", nama: "Sangat Baik", pengali: 1.25 },
  ],
  savedSkenario: [
    {
      id: "sk-1",
      pegawaiId: "pg-1",
      nama: "Baseline",
      jenis: "CUSTOM_BULANAN",
      tahunMulai: 2026,
      bulanMulai: 3,
      predikatAsumsiId: "pred-9",
      catatan: "Simulasi awal",
      createdBy: null,
      createdAt: new Date("2026-01-01T00:00:00Z"),
      updatedAt: new Date("2026-01-01T00:00:00Z"),
      details: [
        { id: "d-1", skenarioId: "sk-1", tahun: 2026, bulan: 4, predikatSkpId: "pred-1", akManual: null },
      ],
    },
    {
      id: "sk-2",
      pegawaiId: "pg-1",
      nama: "Optimis",
      jenis: "FIXED_PREDIKAT",
      tahunMulai: 2027,
      bulanMulai: 1,
      predikatAsumsiId: "pred-2",
      catatan: null,
      createdBy: null,
      createdAt: new Date("2026-01-01T00:00:00Z"),
      updatedAt: new Date("2026-01-01T00:00:00Z"),
      details: [],
    },
  ],
  akBulanan: [{ tahun: TAHUN, bulan: 2, akFinal: 0.5 }],
  periodeAktif: [
    { id: "pr-1", nama: "Periode April", tahun: 2027, tanggalEfektif: new Date("2027-04-01T00:00:00Z") },
  ],
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.skenarioProps.length = 0;
  mocks.requirePageRole.mockResolvedValue({ user: { id: "u-1", role: "ADMIN" } });
  mocks.pageData.mockResolvedValue(
    okv({
      rows: [
        {
          id: "pg-1",
          namaLengkap: "Sari Dewi",
          nip: "197001012000032001",
          jenjangNama: "Ahli Pertama",
          golonganKode: "III/b",
          golonganTeks: "",
          pakTerakhir: { nilaiAkKumulatif: 12.5, tanggalPak: new Date("2026-01-15T00:00:00Z") },
          jumlahAkBulananTahun: 5,
        },
        {
          id: "pg-2",
          namaLengkap: "Budi Santoso",
          nip: "198001012005011001",
          jenjangNama: null,
          golonganKode: null,
          golonganTeks: "III/a",
          pakTerakhir: null,
          jumlahAkBulananTahun: 0,
        },
      ],
      total: 2,
      ringkasan: { totalPegawai: 30, totalPunyaPak: 12, totalAkTahun: 9 },
    }),
  );
  mocks.opsiSatker.mockResolvedValue(
    okv({ satker: [{ id: "s-1", nama: "BPS Kaltara" }, { id: "s-2", nama: "BPS Tarakan" }] }),
  );
  mocks.profil.mockResolvedValue(okv(profilValue()));
  mocks.simulasi.mockResolvedValue(okv(simulasiData()));
});

describe("PakPegawaiListPage (/kenaikan-pangkat/pegawai)", () => {
  it("guard dipanggil dengan peran baca HR (tanpa KEPALA/PEGAWAI)", async () => {
    await renderPage(PakPegawaiListPage, { searchParams: searchParamsOf() });
    const roles = mocks.requirePageRole.mock.calls[0][0] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN"]));
    expect(roles).not.toContain("KEPALA");
    expect(roles).not.toContain("PEGAWAI");
  });

  it("ringkasan, filter bar menerima opsi satker, baris pegawai + fallback null", async () => {
    const html = await renderPage(PakPegawaiListPage, { searchParams: searchParamsOf() });
    expect(html).toContain("2 pegawai");
    expect(html).toContain("Total pegawai");
    expect(html).toContain("Punya penetapan PAK");
    expect(html).toContain(`AK bulanan terisi ${TAHUN}`);
    expect(html).toContain("[filter:s-1,s-2]");
    expect(html).toContain('href="/kenaikan-pangkat/pegawai/pg-1"');
    expect(html).toContain("Sari Dewi");
    expect(html).toContain("12.50"); // PAK terakhir
    expect(html).toContain("5 bulan terisi");
    expect(html).toContain("Ahli Pertama");
    // Baris kedua: fallback teks golongan lama, nilai kosong, tanpa AK.
    expect(html).toContain("III/a");
    expect(html).toContain("Belum ada");
  });

  it("search/satkerId dipangkas; page aneh → 1; array diabaikan; skip mengikuti halaman", async () => {
    await renderPage(PakPegawaiListPage, {
      searchParams: searchParamsOf({ search: "  sari ", satkerId: "s-1", page: "2" }),
    });
    expect(mocks.pageData).toHaveBeenCalledWith(
      expect.objectContaining({ search: "sari", unitKerjaId: "s-1", tahun: TAHUN, skip: 20, take: 20 }),
    );

    await renderPage(PakPegawaiListPage, {
      searchParams: searchParamsOf({ search: ["x"], page: "0" }),
    });
    expect(mocks.pageData.mock.calls[1][0]).toMatchObject({ skip: 0, take: 20 });
    expect(mocks.pageData.mock.calls[1][0].search).toBeUndefined();
    expect(mocks.pageData.mock.calls[1][0].unitKerjaId).toBeUndefined();
  });

  it("pagination membawa search & satkerId; kosong → pesan", async () => {
    mocks.pageData.mockResolvedValue(
      okv({ rows: [], total: 25, ringkasan: { totalPegawai: 0, totalPunyaPak: 0, totalAkTahun: 0 } }),
    );
    const html = await renderPage(PakPegawaiListPage, {
      searchParams: searchParamsOf({ search: "sari", satkerId: "s-1", page: "2" }),
    });
    expect(html).toContain("Tidak ada pegawai yang cocok");
    expect(html).toContain("page=2");
    expect(html).toContain("search=sari");
    expect(html).toContain("satkerId=s-1");
  });

  it("error domain dari use case tidak ditelan (data maupun satker)", async () => {
    mocks.pageData.mockResolvedValue({ ok: false, error: new Error("db pegawai mati") });
    await expect(renderPage(PakPegawaiListPage, { searchParams: searchParamsOf() })).rejects.toThrow("db pegawai mati");
    mocks.pageData.mockResolvedValue(
      okv({ rows: [], total: 0, ringkasan: { totalPegawai: 0, totalPunyaPak: 0, totalAkTahun: 0 } }),
    );
    mocks.opsiSatker.mockResolvedValue({ ok: false, error: new Error("db satker mati") });
    await expect(renderPage(PakPegawaiListPage, { searchParams: searchParamsOf() })).rejects.toThrow("db satker mati");
  });
});

describe("PakPegawaiDetailPage (/kenaikan-pangkat/pegawai/[id])", () => {
  const props = () => ({ params: paramsOf({ id: "pg-1" }), searchParams: searchParamsOf() });

  it("use case dipanggil dengan pegawaiId/tahun berjalan/actorRole dari session", async () => {
    await renderPage(PakPegawaiDetailPage, props());
    expect(mocks.profil).toHaveBeenCalledWith({
      pegawaiId: "pg-1",
      tahun: TAHUN,
      asumsiPredikatId: undefined,
      penetapanPage: 1,
      actorRole: "ADMIN",
    });
  });

  it("parsing searchParams: tahun 2000–2100, asumsi hanya string, penetapanPage ≥ 1", async () => {
    await renderPage(PakPegawaiDetailPage, {
      params: paramsOf({ id: "pg-9" }),
      searchParams: searchParamsOf({ tahun: String(TAHUN + 1), asumsiPredikatId: "pred-2", penetapanPage: "3" }),
    });
    expect(mocks.profil).toHaveBeenCalledWith(
      expect.objectContaining({ pegawaiId: "pg-9", tahun: TAHUN + 1, asumsiPredikatId: "pred-2", penetapanPage: 3 }),
    );

    await renderPage(PakPegawaiDetailPage, {
      params: paramsOf({ id: "pg-9" }),
      searchParams: searchParamsOf({ tahun: "1999", asumsiPredikatId: ["pred-2"], penetapanPage: "-2" }),
    });
    expect(mocks.profil).toHaveBeenLastCalledWith(
      expect.objectContaining({ tahun: TAHUN, asumsiPredikatId: undefined, penetapanPage: 1 }),
    );
  });

  it("pegawai tidak ada (result !ok) → 404", async () => {
    mocks.profil.mockResolvedValue({ ok: false, error: new Error("apa pun") });
    await expect(renderPage(PakPegawaiDetailPage, props())).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mocks.notFound).toHaveBeenCalledTimes(1);
  });

  it("hero + breadcrumb memakai nama pegawai dan unit kerja", async () => {
    const html = await renderPage(PakPegawaiDetailPage, props());
    expect(html).toContain("[crumb:Sari Dewi]");
    expect(html).toContain("[hero:Sari Dewi|BPS Provinsi Kaltara]");
  });

  it("penetapan PAK: tanggal, golongan, nilai, basis, sumber manual vs impor, hapus hanya non-impor", async () => {
    const html = await renderPage(PakPegawaiDetailPage, props());
    expect(html).toContain("Jan 2026");
    expect(html).toContain("12.500");
    expect(html).toContain("25.00");
    expect(html).toContain("Konversi");
    expect(html).toContain("BAP 2025");
    expect(html).toContain("[del-pak:pt-1]");
    expect(html).toContain("Excel · baris 12");
    expect(html).toContain("Absolut");
    expect(html).not.toContain("[del-pak:pt-2]"); // EXCEL_IMPORT tanpa tombol hapus
    expect(html).toContain("[dialog-pak]");
  });

  it("penetapan kosong → empty state dengan CTA (writable)", async () => {
    mocks.profil.mockResolvedValue(okv(profilValue({ penetapan: [], totalPenetapan: 0 })));
    const html = await renderPage(PakPegawaiDetailPage, props());
    expect(html).toContain("Belum ada penetapan PAK");
    expect(html).toContain("[dialog-pak]");
  });

  it("pagination penetapan membawa tahun & penetapanPage", async () => {
    mocks.profil.mockResolvedValue(okv(profilValue({ totalPenetapan: 12 })));
    const html = await renderPage(PakPegawaiDetailPage, {
      params: paramsOf({ id: "pg-1" }),
      searchParams: searchParamsOf({ penetapanPage: "2" }),
    });
    expect(html).toContain("penetapanPage=2");
    expect(html).toContain(`tahun=${TAHUN}`);
  });

  it("proyeksi AKTUAL lengkap: statistik, baris bulanan + sumber, badge naik, periode terdekat", async () => {
    const html = await renderPage(PakPegawaiDetailPage, props());
    expect(html).toContain("Aktual + Proyeksi Baik");
    expect(html).toContain("1 bulan memakai AK aktual dan");
    expect(html).toContain("2 bulan memakai proyeksi predikat Baik");
    expect(html).toContain("12.50"); // PAK awal
    expect(html).toContain("18.10"); // PAK akhir
    expect(html).toContain("25.00"); // target
    expect(html).toContain("Mei"); // bulan naik
    expect(html).toContain("Naik pangkat");
    expect(html).toContain("Januari");
    expect(html).toContain("Aktual");
    expect(html).toContain("Proyeksi Baik");
    expect(html).toContain("Asumsi"); // baris tanpa sumber
    expect(html).toContain("0.4500");
    expect(html).toContain(`April ${TAHUN + 1}`); // periode usulan terdekat
  });

  it("proyeksi ASUMSI: badge predikat, label AK 1 Bulan, nilai ak satu bulan", async () => {
    mocks.profil.mockResolvedValue(
      okv(
        profilValue({
          proyeksi: proyeksiAktual({
            mode: "ASUMSI",
            predikatSkp: "Baik",
            akSatuBulan: 0.479,
            proyeksi: [{ bulan: 3, nilaiPak: 13.937 }],
            actualMonths: 0,
            forecastMonths: 12,
          }),
        }),
      ),
    );
    const html = await renderPage(PakPegawaiDetailPage, props());
    expect(html).toContain("Asumsi: Baik");
    expect(html).toContain("AK 1 Bulan");
    expect(html).toContain("0.479");
    expect(html).toContain("13.937");
  });

  it("proyeksi tidak lengkap: daftar keterangan + CTA sesuai kebutuhan data", async () => {
    mocks.profil.mockResolvedValue(
      okv(
        profilValue({
          proyeksi: proyeksiAktual({
            lengkap: false,
            keterangan: ["Penetapan PAK belum ada", `Capaian AK bulanan tahun ${TAHUN} belum ada`],
            missingData: ["PENETAPAN_PAK", "AK_BULANAN"],
            proyeksi: [],
          }),
          needsPak: true,
          needsAk: true,
        }),
      ),
    );
    const html = await renderPage(PakPegawaiDetailPage, props());
    expect(html).toContain("Proyeksi tidak dapat dihitung.");
    expect(html).toContain("Penetapan PAK belum ada");
    expect(html).toContain(`Capaian AK bulanan tahun ${TAHUN} belum ada`);
    expect(html).toContain("[dialog-pak]");
    expect(html).toContain("[dialog-ak]");
  });

  it("role non-tulis (PEGAWAI): tanpa semua tombol aksi tulis", async () => {
    mocks.requirePageRole.mockResolvedValue({ user: { id: "u-2", role: "PEGAWAI" } });
    const html = await renderPage(PakPegawaiDetailPage, props());
    expect(html).not.toContain("[dialog-pak]");
    expect(html).not.toContain("[dialog-ak]");
    expect(html).not.toContain("[buat-usulan]");
    expect(html).not.toContain("[edit-usulan]");
    expect(html).not.toContain("[hapus-usulan]");
    expect(html).not.toContain("[del-ak");
    expect(html).not.toContain("[del-pak");
  });

  it("capaian AK bulanan: baris SKP/manual, hapus; riwayat perubahan dengan aksi", async () => {
    const html = await renderPage(PakPegawaiDetailPage, props());
    expect(html).toContain(`Capaian AK Bulanan — ${TAHUN}`);
    expect(html).toContain("Januari");
    expect(html).toContain("Februari");
    expect(html).toContain("SKP");
    expect(html).toContain("Baik");
    expect(html).toContain("Manual 2.5");
    expect(html).toContain("2.500");
    expect(html).toContain("[del-ak:ak-1]");
    expect(html).toContain("Riwayat Perubahan AK");
    expect(html).toContain("DELETE");
    expect(html).toContain("CREATE");
    expect(html).toContain("abcdef12…");
  });

  it("capaian AK kosong → empty state; tanpa riwayat → bagian riwayat hilang", async () => {
    mocks.profil.mockResolvedValue(okv(profilValue({ akBulanan: [], riwayatAk: [] })));
    const html = await renderPage(PakPegawaiDetailPage, props());
    expect(html).toContain(`Belum ada capaian AK bulanan untuk ${TAHUN}`);
    expect(html).not.toContain("Riwayat Perubahan AK");
  });

  it("usulan KP: baris dengan badge & aksi, transisi di label; kosong → empty state + CTA", async () => {
    const html = await renderPage(PakPegawaiDetailPage, props());
    expect(html).toContain("Usulan KP");
    expect(html).toContain("III/b → III/c");
    expect(html).toContain("150.000");
    expect(html).toContain("Memenuhi");
    expect(html).toContain("Tdk Perlu");
    expect(html).toContain("Siap Usul");
    expect(html).toContain("Sudah lolos verifikasi"); // tooltip
    expect(html).toContain("[buat-usulan]");
    expect(html).toContain("[ubah:DIUSULKAN]");
    expect(html).toContain("[hapus-usulan:u-1]");

    mocks.profil.mockResolvedValue(okv(profilValue({ usulanList: [] })));
    const kosong = await renderPage(PakPegawaiDetailPage, props());
    expect(kosong).toContain("Belum ada usulan kenaikan pangkat");
  });

  it("tautan cepat: pilihan tahun & proyeksi asumsi predikat, plus tombol simulasi", async () => {
    const html = await renderPage(PakPegawaiDetailPage, props());
    expect(html).toContain(`href="/kenaikan-pangkat/pegawai/pg-1?tahun=${TAHUN - 1}"`);
    expect(html).toContain(`href="/kenaikan-pangkat/pegawai/pg-1?tahun=${TAHUN}&amp;asumsiPredikatId=pred-1"`);
    expect(html).toContain("Aktual + proyeksi");
    expect(html).toContain('href="/kenaikan-pangkat/pegawai/pg-1/simulasi"');
    expect(html).toContain("Buka Simulasi");
  });
});

describe("SimulasiSkenarioPage (/kenaikan-pangkat/pegawai/[id]/simulasi)", () => {
  const props = () => ({ params: paramsOf({ id: "pg-1" }) });

  it("guard peran baca HR; use case menerima pegawaiId & jendela 3 tahun (tahun berjalan - 2)", async () => {
    await renderPage(SimulasiSkenarioPage, props());
    const roles = mocks.requirePageRole.mock.calls[0][0] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN"]));
    expect(mocks.simulasi).toHaveBeenCalledWith({ pegawaiId: "pg-1", tahunMulai: TAHUN - 2 });
  });

  it("pegawai terhapus/tidak ada → 404", async () => {
    mocks.simulasi.mockResolvedValue(okv(simulasiData({ header: null })));
    await expect(renderPage(SimulasiSkenarioPage, props())).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mocks.notFound).toHaveBeenCalledTimes(1);
  });

  it("anchor dari penetapan terbaru; fallback target/koefisien dari baris jangkar", async () => {
    await renderPage(SimulasiSkenarioPage, props());
    const p = mocks.skenarioProps[0];
    expect(p.nilaiPakAwal).toBe(12.5); // nilaiAkKumulatif penetapan
    expect(p.batasAtas).toBe(25); // golongan penetapan (bukan anchorRow 50)
    expect(p.koefisienTahunan).toBe(5.75); // fallback jenjang dari anchorRow
    expect(p.tahunSekarang).toBe(TAHUN);
    expect(p.namaLengkap).toBe("Sari Dewi");
  });

  it("tanpa penetapan & tanpa jangkar → nilai null, halaman tetap tampil", async () => {
    mocks.simulasi.mockResolvedValue(okv(simulasiData({ penetapanTerbaru: null, anchor: null })));
    const html = await renderPage(SimulasiSkenarioPage, props());
    const p = mocks.skenarioProps[0];
    expect(p.nilaiPakAwal).toBeNull();
    expect(p.batasAtas).toBeNull();
    expect(p.koefisienTahunan).toBeNull();
    expect(html).toContain("[hero:Sari Dewi|BPS Provinsi Kaltara]");
    expect(html).toContain("[skenario]");
  });

  it("skenario tersimpan dipetakan: nama predikat asumsi (tak dikenal → null), detail, periode", async () => {
    await renderPage(SimulasiSkenarioPage, props());
    const p = mocks.skenarioProps[0];
    const saved = p.savedScenarios as Array<Record<string, unknown>>;
    expect(saved).toHaveLength(2);
    expect(saved[0]).toMatchObject({ id: "sk-1", nama: "Baseline", jenis: "CUSTOM_BULANAN", tahunMulai: 2026, catatan: "Simulasi awal", predikatAsumsiNama: null });
    expect(saved[1]).toMatchObject({ nama: "Optimis", predikatAsumsiNama: "Sangat Baik" });
    expect(saved[0].details).toEqual([{ tahun: 2026, bulan: 4, predikatSkpId: "pred-1", akManual: null }]);
    expect(p.periodes).toEqual([{ tahun: 2027, bulan: 4, nama: "Periode April" }]);
    expect(p.akBulananData).toEqual([{ tahun: TAHUN, bulan: 2, akFinal: 0.5 }]);
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.simulasi.mockResolvedValue({ ok: false, error: new Error("db simulasi mati") });
    await expect(renderPage(SimulasiSkenarioPage, props())).rejects.toThrow("db simulasi mati");
  });
});
