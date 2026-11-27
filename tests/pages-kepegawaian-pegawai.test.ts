/**
 * Halaman kepegawaian grup C — /pegawai (daftar), /pegawai/[id] (detail),
 * /pegawai/[id]/edit, /pegawai/kesehatan-data (alias /pegawai/status-data).
 * Guard HR_READ_ROLES, parsing searchParams, empty state, panel akses akun,
 * panel tim (empty state), 404. Resolver composition & komponen klien di-mock; render SSR.
 */

import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { paramsOf, renderPage, searchParamsOf } from "./helpers/render-page";

const mocks = hoisted(() => ({
  requirePageRole: vi.fn(),
  requireScopedPage: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  listPegawai: vi.fn(),
  opsiForm: vi.fn(),
  opsiSatker: vi.fn(),
  getDetail: vi.fn(),
  getPegawai: vi.fn(),
  statusKesehatan: vi.fn(),
  listUnit: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => ({
  requirePageRole: mocks.requirePageRole,
  requireScopedPage: mocks.requireScopedPage,
  requireWrite: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  notFound: mocks.notFound,
  redirect: mocks.redirect,
  usePathname: () => "/pegawai/uji",
}));
vi.mock("@/application/composition/pegawai", () => ({
  resolveListPegawaiUseCase: () => ({ execute: mocks.listPegawai }),
  resolveOpsiFormPegawaiUseCase: () => ({ execute: mocks.opsiForm }),
  resolveOpsiSatkerUseCase: () => ({ execute: mocks.opsiSatker }),
  resolveGetDetailPegawaiUseCase: () => ({ execute: mocks.getDetail }),
  resolveGetPegawaiUseCase: () => ({ execute: mocks.getPegawai }),
  resolveStatusDataKepegawaianUseCase: () => ({ execute: mocks.statusKesehatan }),
}));
vi.mock("@/application/composition/unit-kerja", () => ({
  resolveListUnitKerjaUseCase: () => ({ execute: mocks.listUnit }),
}));
// Komponen klien (form/filter/tombol aksi) & modul server action: bukan isi
// halaman yang diuji; menarik server action/graph berat. Stub string.
vi.mock("../src/app/(dashboard)/(kepegawaian)/pegawai/filter-bar", () => ({
  PegawaiFilterBar: ({ satkerOptions }: { satkerOptions: { nama: string }[] }) =>
    `[filter:${satkerOptions.map((s) => s.nama).join("|")}]`,
}));
vi.mock("../src/app/(dashboard)/(kepegawaian)/pegawai/pegawai-create-button", () => ({
  PegawaiCreateButton: () => "[buat-pegawai]",
}));
vi.mock("../src/app/(dashboard)/(kepegawaian)/pegawai/pegawai-sync-button", () => ({
  PegawaiSyncButton: ({ canFullSnapshot }: { canFullSnapshot: boolean }) =>
    `[sync:${canFullSnapshot ? "penuh" : "delta"}]`,
}));
vi.mock(
  "../src/app/(dashboard)/(kepegawaian)/pegawai/kesehatan-data/kesehatan-data-filter-bar",
  () => ({
    KesehatanDataFilterBar: ({ satkerOptions }: { satkerOptions: unknown[] }) =>
      `[filter-kesehatan:${satkerOptions.length}]`,
  }),
);
vi.mock("../src/app/(dashboard)/(kepegawaian)/pegawai/[id]/hapus-pegawai", () => ({
  HapusPegawai: ({ nip }: { nip: string }) => `[hapus:${nip}]`,
}));
vi.mock("../src/app/(dashboard)/(kepegawaian)/pegawai/pegawai-edit-form", () => ({
  PegawaiEditForm: ({
    pegawaiId,
    initialValues,
  }: {
    pegawaiId: string;
    initialValues: { namaLengkap: string; nip: string };
  }) => `[form-edit:${pegawaiId}:${initialValues.namaLengkap}:${initialValues.nip}]`,
}));
vi.mock("../src/app/(dashboard)/(kepegawaian)/pegawai/[id]/account-actions", () => ({
  createPegawaiAccountAction: vi.fn(),
  togglePegawaiAccountStatusAction: vi.fn(),
  updatePegawaiAccountRolesAction: vi.fn(),
}));
import { RiwayatTimPanel } from "../src/app/(dashboard)/(kepegawaian)/pegawai/[id]/riwayat-tim-panel";
import PegawaiPage from "../src/app/(dashboard)/(kepegawaian)/pegawai/page";
import PegawaiDetailPage from "../src/app/(dashboard)/(kepegawaian)/pegawai/[id]/page";
import PegawaiEditPage from "../src/app/(dashboard)/(kepegawaian)/pegawai/[id]/edit/page";
import KesehatanDataPage from "../src/app/(dashboard)/(kepegawaian)/pegawai/kesehatan-data/page";
import { NotFoundError } from "../src/core/errors/domain-error";
import { formatDurasi, hitungMasaKerja, hitungUsia } from "../src/shared/utils/masa-kerja";

const okv = <T>(value: T) => ({ ok: true as const, value });
const sesi = (role: string) => ({ user: { id: "u-1", role } });
const sesiScoped = (role: string, scope: string[] | null) => ({
  session: { user: { id: "u-1", role } },
  scope,
});

/** Fixture pegawai sintetis — seluruh field entitas Pegawai, tanpa data nyata. */
const pegawaiFixture = (over: Record<string, unknown> = {}) => {
  const props = {
    id: "pg-1",
    kinaraUserId: null,
    unitKerjaId: "s-1",
    atasanId: null,
    nip: "198001012005011001",
    nipBps: "36001",
    namaLengkap: "Sari Dewi",
    email: "sari.dw@uji.test",
    nomorHp: "081200000001",
    username: "sari.dw",
    jabatan: "Statistisi Ahli Pertama",
    jabatanPenugasan: null,
    jenisJabatan: "FUNGSIONAL",
    jenjangJabatanId: "jj-1",
    golongan: "III/b",
    golonganId: "g-1",
    eselon: null,
    role: "STAF",
    status: "AKTIF",
    statusKepegawaian: "PNS",
    tempatLahir: "Tarakan",
    tanggalLahir: new Date(1990, 4, 10),
    jenisKelamin: "PR",
    agama: null,
    alamatAsal: null,
    pendidikanTerakhir: "S2 Statistika",
    tglIjazah: new Date(2014, 2, 20),
    tmtCpns: new Date(2015, 3, 1),
    tmtGolongan: new Date(2020, 9, 1),
    tmtJabatan: new Date(2021, 1, 1),
    tanggalMasuk: new Date(2015, 3, 1),
    foto: null,
    createdAt: new Date(2026, 0, 1),
    updatedAt: new Date(2026, 0, 1),
    deletedAt: null,
    ...over,
  };
  return { ...props, toJSON: () => props };
};

const detailFixture = (over: Record<string, unknown> = {}) => ({
  pegawai: pegawaiFixture(),
  unitKerjaNama: "BPS Provinsi Kaltara",
  jenjangNama: "Ahli Pertama",
  atasan: { id: "pg-9", namaLengkap: "Atasan Satu" },
  userAkun: null,
  riwayatJabatan: [
    {
      id: "rj-2",
      jabatan: "Statistisi Ahli Pertama",
      tglMulai: new Date(2021, 1, 1),
      tglSelesai: null,
      unitKerjaNama: "BPS Provinsi Kaltara",
    },
    {
      id: "rj-1",
      jabatan: "Pengolah Data",
      tglMulai: new Date(2015, 3, 1),
      tglSelesai: new Date(2021, 0, 31),
      unitKerjaNama: "BPS Kota Tarakan",
    },
  ],
  totalRiwayatJabatan: 2,
  keanggotaanAktif: [
    {
      id: "ka-1",
      timNama: "Tim Susenas",
      satkerNama: "BPS Provinsi Kaltara",
      jabatanPenugasanNama: "Anggota",
    },
  ],
  ...over,
});

const akunFixture = (over: Record<string, unknown> = {}) => ({
  id: "u-9",
  email: "sari.akun@uji.test",
  name: "Sari Dewi",
  isActive: true,
  activeRole: "PEGAWAI",
  roles: [{ role: "PEGAWAI" }, { role: "KEPALA" }],
  ...over,
});

const barisKesehatan = (over: Record<string, unknown> = {}) => ({
  pegawaiId: "pg-1",
  namaLengkap: "Sari Dewi",
  nip: "198001012005011001",
  jabatan: "Statistisi Ahli Pertama",
  satkerId: "s-1",
  satkerNama: "BPS Provinsi Kaltara",
  masterStatus: "SIAP",
  abkStatus: "PERLU_DATA",
  pakStatus: "PERLU_AKSI",
  mutasiTbStatus: "SIAP",
  akunStatus: "PERLU_DATA",
  issues: [{ modul: "ABK", message: "Formasi ABK belum dipetakan" }],
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePageRole.mockResolvedValue(sesi("ADMIN"));
  mocks.requireScopedPage.mockResolvedValue(sesiScoped("ADMIN", null));
  mocks.opsiForm.mockResolvedValue(
    okv({
      satker: [
        { id: "s-1", nama: "BPS Provinsi Kaltara" },
        { id: "s-2", nama: "BPS Kota Tarakan" },
      ],
      jenjang: [{ id: "jj-1", nama: "Ahli Pertama" }],
      golongan: [{ id: "g-1", kode: "III/b" }],
      atasan: [{ id: "pg-9", nama: "Atasan Satu", unitKerjaId: "s-1" }],
    }),
  );
  mocks.opsiSatker.mockResolvedValue(
    okv({ satker: [{ id: "s-1", nama: "BPS Provinsi Kaltara" }] }),
  );
  mocks.listUnit.mockResolvedValue(
    okv({
      data: [
        { id: "s-1", name: "BPS Provinsi Kaltara" },
        { id: "s-2", name: "BPS Kota Tarakan" },
      ],
      total: 2,
    }),
  );
  mocks.listPegawai.mockResolvedValue(okv({ data: [pegawaiFixture()], total: 1 }));
  mocks.getDetail.mockResolvedValue(okv(detailFixture()));
  mocks.getPegawai.mockResolvedValue(okv(pegawaiFixture()));
  mocks.statusKesehatan.mockResolvedValue(
    okv({
      tahun: 2026,
      summary: {
        total: 1,
        masterSiap: 1,
        abkSiap: 0,
        pakSiap: 0,
        mutasiTbSiap: 1,
        akunSiap: 0,
      },
      rows: [barisKesehatan()],
      pagination: { page: 1, limit: 20, total: 1 },
    }),
  );
});

describe("PegawaiPage (daftar)", () => {
  it("guard dipanggil persis dengan HR_READ_ROLES — tanpa PEGAWAI dan KEPALA", async () => {
    await renderPage(PegawaiPage, { searchParams: searchParamsOf() });
    expect(mocks.requirePageRole).toHaveBeenCalledTimes(1);
    expect(mocks.requirePageRole).toHaveBeenCalledWith(["SUPER_ADMIN", "ADMIN"]);
  });

  it("filter searchParams: string dipangkas, enum tak valid dibuang, page minimal 1", async () => {
    await renderPage(PegawaiPage, {
      searchParams: searchParamsOf({
        search: "  sari ",
        unitKerjaId: "s-1",
        jenisJabatan: "FUNGSIONAL",
        statusKepegawaian: "PNS",
        page: "-3",
      }),
    });
    expect(mocks.listPegawai).toHaveBeenCalledWith({
      search: "sari",
      unitKerjaId: "s-1",
      jenisJabatan: "FUNGSIONAL",
      statusKepegawaian: "PNS",
      page: 1,
      limit: 20,
    });

    await renderPage(PegawaiPage, {
      searchParams: searchParamsOf({
        jenisJabatan: "JPT' OR 1=1 --",
        statusKepegawaian: "SEMBARANGAN",
        page: "abc",
      }),
    });
    expect(mocks.listPegawai).toHaveBeenLastCalledWith({
      search: undefined,
      unitKerjaId: undefined,
      jenisJabatan: undefined,
      statusKepegawaian: undefined,
      page: 1,
      limit: 20,
    });
  });

  it("baris pegawai: tautan nama + NIP, jabatan, satker (tak dikenal '—'), golongan, badge status", async () => {
    mocks.listPegawai.mockResolvedValue(
      okv({
        data: [
          pegawaiFixture(),
          pegawaiFixture({
            id: "pg-2",
            namaLengkap: "Budi Santoso",
            nip: "198502102010012002",
            jabatan: "Pengolah Data",
            unitKerjaId: "s-tak-dikenal",
            golongan: "II/a",
            status: "CUTI",
          }),
        ],
        total: 2,
      }),
    );
    const html = await renderPage(PegawaiPage, { searchParams: searchParamsOf() });
    expect(html).toContain("2 pegawai terdaftar");
    expect(html).toContain('href="/pegawai/pg-1"');
    expect(html).toContain("Sari Dewi");
    expect(html).toContain("198001012005011001");
    expect(html).toContain("Statistisi Ahli Pertama");
    expect(html).toContain("BPS Provinsi Kaltara");
    expect(html).toContain("Budi Santoso");
    expect(html).toContain("—"); // satker tak dikenal
    expect(html).toContain("II/a");
    expect(html).toContain(">Aktif<");
    expect(html).toContain(">Cuti<");
    expect(html).toContain("Lihat detail Sari Dewi");
  });

  it("tombol tulis hanya untuk ADMIN/SUPER_ADMIN; snapshot penuh hanya SUPER_ADMIN", async () => {
    const admin = await renderPage(PegawaiPage, { searchParams: searchParamsOf() });
    expect(admin).toContain("[buat-pegawai]");
    expect(admin).toContain("[sync:delta]");

    mocks.requirePageRole.mockResolvedValue(sesi("SUPER_ADMIN"));
    const superAdmin = await renderPage(PegawaiPage, { searchParams: searchParamsOf() });
    expect(superAdmin).toContain("[sync:penuh]");

    // Role non-tulis (sintetis — guard nyata memang hanya SUPER_ADMIN/ADMIN).
    mocks.requirePageRole.mockResolvedValue(sesi("KEPALA"));
    const kepala = await renderPage(PegawaiPage, { searchParams: searchParamsOf() });
    expect(kepala).not.toContain("[buat-pegawai]");
    expect(kepala).not.toContain("[sync:");
  });

  it("opsi satker diteruskan ke filter bar", async () => {
    const html = await renderPage(PegawaiPage, { searchParams: searchParamsOf() });
    expect(html).toContain("[filter:BPS Provinsi Kaltara|BPS Kota Tarakan]");
  });

  it("hasil kosong → empty state", async () => {
    mocks.listPegawai.mockResolvedValue(okv({ data: [], total: 0 }));
    const html = await renderPage(PegawaiPage, { searchParams: searchParamsOf() });
    expect(html).toContain("0 pegawai terdaftar");
    expect(html).toContain("Tidak ada pegawai yang cocok");
    expect(html).toContain("Coba kata kunci lain atau reset filter.");
  });

  it("pagination multi-halaman membawa seluruh filter", async () => {
    mocks.listPegawai.mockResolvedValue(okv({ data: [pegawaiFixture()], total: 45 }));
    const html = await renderPage(PegawaiPage, {
      searchParams: searchParamsOf({
        search: "sari",
        unitKerjaId: "s-1",
        jenisJabatan: "FUNGSIONAL",
      }),
    });
    expect(html).toContain("Menampilkan 1–20 dari 45");
    expect(html).toContain("page=2");
    expect(html).toContain("search=sari");
    expect(html).toContain("unitKerjaId=s-1");
    expect(html).toContain("jenisJabatan=FUNGSIONAL");
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.listPegawai.mockResolvedValue({ ok: false, error: new Error("gagal daftar pegawai") });
    await expect(renderPage(PegawaiPage, { searchParams: searchParamsOf() })).rejects.toThrow(
      "gagal daftar pegawai",
    );
  });
});

describe("PegawaiDetailPage", () => {
  const props = (sp: Record<string, string | string[] | undefined> = {}) => ({
    params: paramsOf({ id: "pg-1" }),
    searchParams: searchParamsOf(sp),
  });

  it("guard HR_READ_ROLES; riwayatPage diparse jadi skip/take, tak valid jatuh ke 1", async () => {
    await renderPage(PegawaiDetailPage, props({ riwayatPage: "3" }));
    expect(mocks.requirePageRole).toHaveBeenCalledWith(["SUPER_ADMIN", "ADMIN"]);
    expect(mocks.getDetail).toHaveBeenCalledWith({
      id: "pg-1",
      riwayatSkip: 20,
      riwayatTake: 10,
    });

    await renderPage(PegawaiDetailPage, props({ riwayatPage: "0" }));
    expect(mocks.getDetail).toHaveBeenLastCalledWith({
      id: "pg-1",
      riwayatSkip: 0,
      riwayatTake: 10,
    });
  });

  it("use case gagal (jenis apa pun) → 404, bukan error boundary", async () => {
    mocks.getDetail.mockResolvedValue({ ok: false, error: new Error("db mati") });
    await expect(renderPage(PegawaiDetailPage, props())).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mocks.notFound).toHaveBeenCalledTimes(1);
  });

  it("hero: nama, jabatan, badge status/status kepegawaian/jenis jabatan", async () => {
    const html = await renderPage(PegawaiDetailPage, props());
    expect(html).toContain("Sari Dewi");
    expect(html).toContain("Statistisi Ahli Pertama");
    expect(html).toContain(">Aktif<");
    expect(html).toContain(">PNS<");
    expect(html).toContain(">Fungsional<");
    expect(html).toContain("BPS Provinsi Kaltara");

    mocks.getDetail.mockResolvedValue(
      okv(detailFixture({ pegawai: pegawaiFixture({ statusKepegawaian: null }) })),
    );
    const tanpaStatus = await renderPage(PegawaiDetailPage, props());
    expect(tanpaStatus).not.toContain(">PNS<");
  });

  it("KPI: masa kerja & usia dihitung dari tanggal jangkar, helper tanggal id-ID", async () => {
    const html = await renderPage(PegawaiDetailPage, props());
    expect(html).toContain(formatDurasi(hitungMasaKerja(new Date(2015, 3, 1))));
    expect(html).toContain(`TMT CPNS 01 April 2015`);
    expect(html).toContain(`${hitungUsia(new Date(1990, 4, 10))} tahun`);
    expect(html).toContain("Tarakan, 10 Mei 1990");
    expect(html).toContain("III/b");
    expect(html).toContain("S2 Statistika");
    expect(html).toContain("Ijazah 20 Maret 2014");
  });

  it("identitas: NIP/NIP BPS/username/email/nomor HP; field null dirender '-'", async () => {
    const html = await renderPage(PegawaiDetailPage, props());
    expect(html).toContain("198001012005011001");
    expect(html).toContain("36001");
    expect(html).toContain("sari.dw");
    expect(html).toContain("sari.dw@uji.test");
    expect(html).toContain("081200000001");
    expect(html).toContain("Perempuan");

    mocks.getDetail.mockResolvedValue(
      okv(
        detailFixture({
          pegawai: pegawaiFixture({ jenisKelamin: null, tempatLahir: null }),
        }),
      ),
    );
    const nullHtml = await renderPage(PegawaiDetailPage, props());
    expect(nullHtml).not.toContain("Perempuan");
    expect(nullHtml).not.toContain(">Tarakan<"); // riwayat jabatan masih memuat kota lain
  });

  it("riwayat jabatan: aktif berbadge 'Sekarang', masa lalu berjarak tanggal; kosong → pesan", async () => {
    const html = await renderPage(PegawaiDetailPage, props());
    expect(html).toContain("Statistisi Ahli Pertama");
    expect(html).toContain(">Sekarang<");
    expect(html).toContain("01 Februari 2021");
    expect(html).toContain("Pengolah Data");
    expect(html).toContain("01 April 2015");
    expect(html).toContain("31 Januari 2021");
    expect(html).toContain("BPS Kota Tarakan");

    mocks.getDetail.mockResolvedValue(
      okv(detailFixture({ riwayatJabatan: [], totalRiwayatJabatan: 0 })),
    );
    const kosong = await renderPage(PegawaiDetailPage, props());
    expect(kosong).toContain("Belum ada riwayat jabatan.");
  });

  it("riwayat jabatan banyak halaman → pagination bawa riwayatPage", async () => {
    mocks.getDetail.mockResolvedValue(okv(detailFixture({ totalRiwayatJabatan: 25 })));
    const html = await renderPage(PegawaiDetailPage, props());
    expect(html).toContain("riwayatPage=2");
  });

  it("aksi tulis (writable): ADMIN melihat Edit + bagian hapus; role non-tulis tidak", async () => {
    const html = await renderPage(PegawaiDetailPage, props());
    expect(html).toContain('href="/pegawai/pg-1/edit"');
    expect(html).toContain("Hapus pegawai dari sistem");
    expect(html).toContain("[hapus:198001012005011001]");

    mocks.requirePageRole.mockResolvedValue(sesi("KEPALA"));
    const kepala = await renderPage(PegawaiDetailPage, props());
    expect(kepala).not.toContain('href="/pegawai/pg-1/edit"');
    expect(kepala).not.toContain("Hapus pegawai dari sistem");
    expect(kepala).not.toContain("[hapus:");
  });

  it("jabatan penugasan: keanggotaan aktif dirinci; kosong '—' + data lama bila ada", async () => {
    const html = await renderPage(PegawaiDetailPage, props());
    expect(html).toContain("Anggota · Tim Susenas · BPS Provinsi Kaltara");

    mocks.getDetail.mockResolvedValue(
      okv(
        detailFixture({
          keanggotaanAktif: [],
          pegawai: pegawaiFixture({ jabatanPenugasan: "Ketua Tim Lama" }),
        }),
      ),
    );
    const kosong = await renderPage(PegawaiDetailPage, props());
    expect(kosong).toContain("Data lama: Ketua Tim Lama");
  });

  it("atasan: tautan bila ada, tanpa tautan bila null", async () => {
    const html = await renderPage(PegawaiDetailPage, props());
    expect(html).toContain("Atasan Satu");
    // href di page "/pegawai/" — trailing slash dinormalisasi next/link.
    expect(html).toContain('href="/pegawai"');

    mocks.getDetail.mockResolvedValue(okv(detailFixture({ atasan: null })));
    const tanpa = await renderPage(PegawaiDetailPage, props());
    expect(tanpa).not.toContain("Atasan Satu");
  });

  it("akun ada: data akun + tombol sesuai status aktif", async () => {
    mocks.getDetail.mockResolvedValue(okv(detailFixture({ userAkun: akunFixture() })));
    const html = await renderPage(PegawaiDetailPage, props());
    expect(html).toContain("sari.akun@uji.test");
    expect(html).toContain("Nonaktifkan Akun");
    expect(html).toContain("Simpan Role");
    expect(html).not.toContain("Buat Akun");

    mocks.getDetail.mockResolvedValue(
      okv(detailFixture({ userAkun: akunFixture({ isActive: false }) })),
    );
    const nonaktif = await renderPage(PegawaiDetailPage, props());
    expect(nonaktif).toContain("Aktifkan Akun");
    expect(nonaktif).not.toContain("Nonaktifkan Akun");
  });

  it("role yang bisa dikelola: ADMIN hanya Kepala & Pegawai; SUPER_ADMIN semua", async () => {
    mocks.getDetail.mockResolvedValue(okv(detailFixture({ userAkun: akunFixture() })));
    const admin = await renderPage(PegawaiDetailPage, props());
    expect(admin).toContain(">Kepala<");
    expect(admin).toContain(">Pegawai<");
    expect(admin).not.toContain(">Superadmin<");
    expect(admin).not.toContain(">Admin<");

    mocks.requirePageRole.mockResolvedValue(sesi("SUPER_ADMIN"));
    const superAdmin = await renderPage(PegawaiDetailPage, props());
    expect(superAdmin).toContain(">Superadmin<");
    expect(superAdmin).toContain(">Admin<");
    expect(superAdmin).toContain(">Kepala<");
    expect(superAdmin).toContain(">Pegawai<");
  });

  it("tanpa akun → form buat akun", async () => {
    const html = await renderPage(PegawaiDetailPage, props());
    expect(html).toContain("Buat Akun");
    expect(html).toContain("Password Awal");
    expect(html).toContain('value="sari.dw@uji.test"'); // default email dari pegawai
  });

  it("akunWarning dari query dirender sebagai peringatan", async () => {
    const html = await renderPage(
      PegawaiDetailPage,
      props({ akunWarning: "Akun dinonaktifkan otomatis" }),
    );
    expect(html).toContain("Akun dinonaktifkan otomatis");
  });

  it("panel tim dirender di bagian bawah halaman sebagai empty state", async () => {
    const html = await renderPage(PegawaiDetailPage, props());
    expect(html).toContain("Belum ada data tim.");
  });
});

describe("RiwayatTimPanel", () => {
  it("menampilkan empty state yang jelas tanpa memanggil use case tim", async () => {
    const html = await renderPage(RiwayatTimPanel, {});
    expect(html).toContain("Riwayat Tim");
    expect(html).toContain("Belum ada data tim.");
  });
});
