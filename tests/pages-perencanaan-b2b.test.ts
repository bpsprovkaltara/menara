/**
 * Halaman (grup B2b) — Server Component: pemetaan nama ABK (WRITE_ROLES),
 * index rencana (redirect ke periode aktif), jabatan penugasan & fungsi tim
 * (tabel referensi), unit kerja (pohon organisasi + parsing tahun).
 * Resolver di-mock; render SSR.
 */

import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { renderPage, searchParamsOf } from "./helpers/render-page";

const mocks = hoisted(() => ({
  requirePageRole: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  pemetaanList: vi.fn(),
  pemetaanOptions: vi.fn(),
  ensurePeriode: vi.fn(),
  listJabatanPenugasan: vi.fn(),
  listFungsi: vi.fn(),
  pohonUnit: vi.fn(),
  pemetaanProps: [] as Array<Record<string, unknown>>,
  pohonProps: [] as Array<Record<string, unknown>>,
  jabatanSheetRows: [] as Array<Record<string, unknown> | undefined>,
  jabatanDeleteRows: [] as Array<Record<string, unknown>>,
  fungsiSheetRows: [] as Array<Record<string, unknown> | undefined>,
  fungsiDeleteRows: [] as Array<Record<string, unknown>>,
}));

vi.mock("@/shared/lib/authz", () => ({ requirePageRole: mocks.requirePageRole }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/application/composition/abk-name-mapping", () => ({
  resolveKelolaPemetaanNama: () => ({
    list: mocks.pemetaanList,
    options: mocks.pemetaanOptions,
  }),
}));
vi.mock("@/application/composition/periode-perencanaan", () => ({
  resolveEnsurePeriodePerencanaanUseCase: () => ({ execute: mocks.ensurePeriode }),
}));
vi.mock("@/application/composition/jabatan-penugasan", () => ({
  resolveListJabatanPenugasanUseCase: () => ({ execute: mocks.listJabatanPenugasan }),
}));
vi.mock("@/application/composition/tim-kerja", () => ({
  resolveListFungsiTimUseCase: () => ({ execute: mocks.listFungsi }),
}));
vi.mock("@/application/composition/unit-kerja", () => ({
  resolvePohonUnitKerjaUseCase: () => ({ execute: mocks.pohonUnit }),
}));
// Komponen klien: stub; props row direkam untuk assert passthrough.
vi.mock("../src/app/(dashboard)/perencanaan/pemetaan-nama/pemetaan-nama-view", () => ({
  PemetaanNamaView: (props: Record<string, unknown>) => {
    mocks.pemetaanProps.push(props);
    return "[pemetaan-view]";
  },
}));
vi.mock("../src/app/(dashboard)/(kepegawaian)/unit-kerja/pohon-unit-kerja-view", () => ({
  PohonUnitKerjaView: (props: Record<string, unknown>) => {
    mocks.pohonProps.push(props);
    return "[pohon-view]";
  },
}));
vi.mock("../src/app/(dashboard)/(kepegawaian)/tim-kerja/jabatan-penugasan/jabatan-penugasan-form-drawer", () => ({
  JabatanPenugasanFormSheet: ({ row }: { row?: Record<string, unknown> }) => {
    mocks.jabatanSheetRows.push(row);
    return "[sheet-jp]";
  },
}));
vi.mock("../src/app/(dashboard)/(kepegawaian)/tim-kerja/jabatan-penugasan/jabatan-penugasan-row-actions", () => ({
  JabatanPenugasanDeleteButton: ({ row }: { row: Record<string, unknown> }) => {
    mocks.jabatanDeleteRows.push(row);
    return "[hapus-jp]";
  },
}));
vi.mock("../src/app/(dashboard)/(kepegawaian)/tim-kerja/fungsi/fungsi-form-drawer", () => ({
  FungsiFormSheet: ({ row }: { row?: Record<string, unknown> }) => {
    mocks.fungsiSheetRows.push(row);
    return "[sheet-fungsi]";
  },
}));
vi.mock("../src/app/(dashboard)/(kepegawaian)/tim-kerja/fungsi/fungsi-row-actions", () => ({
  FungsiDeleteButton: ({ row }: { row: Record<string, unknown> }) => {
    mocks.fungsiDeleteRows.push(row);
    return "[hapus-fungsi]";
  },
}));

import PemetaanNamaPage from "../src/app/(dashboard)/perencanaan/pemetaan-nama/page";
import RencanaIndexPage from "../src/app/(dashboard)/perencanaan/rencana/page";
import JabatanPenugasanPage from "../src/app/(dashboard)/(kepegawaian)/tim-kerja/jabatan-penugasan/page";
import FungsiTimPage from "../src/app/(dashboard)/(kepegawaian)/tim-kerja/fungsi/page";
import UnitKerjaPage from "../src/app/(dashboard)/(kepegawaian)/unit-kerja/page";

const okv = <T>(value: T) => ({ ok: true as const, value });

const sesi = (role: string) => ({ user: { id: "u-1", role } });

const pemetaanRow = {
  id: "pm-1",
  satkerId: "s-1",
  namaSumber: "Statistik Ahli",
  pegawaiId: "pg-1",
  alasan: "Ejaan workbook",
  namaNormal: "statistik ahli",
  satker: { id: "s-1", name: "BPS Provinsi Kaltara", kodeBps: "6500" },
  pegawai: { id: "pg-1", namaLengkap: "Sari Dewi" },
};

const pemetaanOptions = {
  satker: [{ id: "s-1", name: "BPS Provinsi Kaltara", kodeBps: "6500" }],
  pegawai: [
    { id: "pg-1", namaLengkap: "Sari Dewi", nipMasked: "19****", unitKerjaId: "s-1" },
  ],
};

const periode = (id: string) => ({
  id,
  tahun: 2026,
  semester: 2,
  tanggalMulai: new Date("2026-07-01T00:00:00Z"),
  tanggalSelesai: new Date("2026-12-31T00:00:00Z"),
  finalisasiPada: null,
  finalisasiOlehId: null,
  createdAt: new Date("2026-06-01T00:00:00Z"),
  updatedAt: new Date("2026-06-01T00:00:00Z"),
});

const refRow = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  kode: "KT",
  nama: `Nama ${id}`,
  deskripsi: null,
  sortOrder: 1,
  ...over,
});

const pohonHasil = (over: Record<string, unknown> = {}) => ({
  tahun: 2026,
  tahunTersedia: [2025, 2026],
  pohon: [],
  satkerMeta: {},
  ringkasan: { totalSatker: 2, totalFormasi: 5, totalPegawai: 9, totalLuarFormasi: 1 },
  unitTanpaData: [],
  ...over,
});

const guardRoles = (mock: ReturnType<typeof vi.fn>) => mock.mock.calls[0][0] as string[];

beforeEach(() => {
  vi.clearAllMocks();
  // Array rekam props komponen bukan mock fn: kosongkan manual tiap test.
  for (const rekam of [
    mocks.pemetaanProps,
    mocks.pohonProps,
    mocks.jabatanSheetRows,
    mocks.jabatanDeleteRows,
    mocks.fungsiSheetRows,
    mocks.fungsiDeleteRows,
  ])
    rekam.length = 0;
  mocks.requirePageRole.mockResolvedValue(sesi("ADMIN"));
  mocks.pemetaanList.mockResolvedValue(okv([pemetaanRow]));
  mocks.pemetaanOptions.mockResolvedValue(okv(pemetaanOptions));
  mocks.ensurePeriode.mockResolvedValue(
    okv({ active: periode("p-1"), next: periode("p-2") }),
  );
  mocks.listJabatanPenugasan.mockResolvedValue(
    okv([
      refRow("jp-1", { kode: "KETUA", nama: "Ketua Tim", deskripsi: "Memimpin tim", sortOrder: 1 }),
      refRow("jp-2", { kode: "PPK", nama: "PPK", sortOrder: 2 }),
    ]),
  );
  mocks.listFungsi.mockResolvedValue(
    okv([
      refRow("fn-1", { kode: "SOSIAL", nama: "Sosial", deskripsi: "Bidang sosial" }),
      refRow("fn-2", { kode: "PRODUKSI", nama: "Produksi" }),
    ]),
  );
  mocks.pohonUnit.mockResolvedValue(okv(pohonHasil()));
});

describe("PemetaanNamaPage (perencanaan/pemetaan-nama)", () => {
  it("guard hanya peran tulis (SUPER_ADMIN/ADMIN): KEPALA dan PEGAWAI ditolak", async () => {
    await renderPage(PemetaanNamaPage, {});
    const roles = guardRoles(mocks.requirePageRole);
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN"]));
    expect(roles).not.toContain("KEPALA");
    expect(roles).not.toContain("PEGAWAI");
  });

  it("list dan options diambil, hasil unwrap masuk view; ada tautan kembali", async () => {
    const html = await renderPage(PemetaanNamaPage, {});
    expect(mocks.pemetaanList).toHaveBeenCalledTimes(1);
    expect(mocks.pemetaanOptions).toHaveBeenCalledTimes(1);
    expect(html).toContain("Pemetaan Nama ABK");
    expect(html).toContain('href="/perencanaan"');
    expect(html).toContain("[pemetaan-view]");
    expect(mocks.pemetaanProps.at(-1)).toEqual({ rows: [pemetaanRow], options: pemetaanOptions });
  });

  it("error domain dari list maupun options tidak ditelan", async () => {
    mocks.pemetaanList.mockResolvedValue({ ok: false, error: new Error("gagal list") });
    await expect(renderPage(PemetaanNamaPage, {})).rejects.toThrow("gagal list");

    mocks.pemetaanList.mockResolvedValue(okv([]));
    mocks.pemetaanOptions.mockResolvedValue({ ok: false, error: new Error("gagal opsi") });
    await expect(renderPage(PemetaanNamaPage, {})).rejects.toThrow("gagal opsi");
  });
});

describe("RencanaIndexPage (perencanaan/rencana)", () => {
  it("guard peran dashboard administratif: tanpa PEGAWAI", async () => {
    await expect(renderPage(RencanaIndexPage, {})).rejects.toThrow(
      "NEXT_REDIRECT:/perencanaan/rencana/p-1",
    );
    const roles = guardRoles(mocks.requirePageRole);
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "KEPALA"]));
    expect(roles).not.toContain("PEGAWAI");
  });

  it("menyelesaikan periode aktif lalu redirect ke detailnya", async () => {
    await expect(renderPage(RencanaIndexPage, {})).rejects.toThrow(
      "NEXT_REDIRECT:/perencanaan/rencana/p-1",
    );
    expect(mocks.ensurePeriode).toHaveBeenCalledTimes(1);
    expect(mocks.redirect).toHaveBeenCalledWith("/perencanaan/rencana/p-1");
  });

  it("error domain dari use case → redirect tidak terjadi", async () => {
    mocks.ensurePeriode.mockResolvedValue({ ok: false, error: new Error("gagal periode") });
    await expect(renderPage(RencanaIndexPage, {})).rejects.toThrow("gagal periode");
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});

describe("JabatanPenugasanPage (tim-kerja/jabatan-penugasan)", () => {
  it("guard peran baca HR; PEGAWAI tidak boleh", async () => {
    await renderPage(JabatanPenugasanPage, {});
    const roles = guardRoles(mocks.requirePageRole);
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN"]));
    expect(roles).not.toContain("PEGAWAI");
  });

  it("baris terisi: jumlah, kolom, deskripsi null jadi —, tombol edit/hapus per baris", async () => {
    const html = await renderPage(JabatanPenugasanPage, {});
    expect(html).toContain("2 jabatan terdaftar");
    expect(html).toContain("KETUA");
    expect(html).toContain("Ketua Tim");
    expect(html).toContain("Memimpin tim");
    expect(html).toContain("PPK");
    expect(html).toContain(">—<");
    expect(html).toContain("[sheet-jp]");
    expect(html).toContain("[hapus-jp]");
    expect(mocks.jabatanSheetRows).toEqual([undefined, { id: "jp-1", kode: "KETUA", nama: "Ketua Tim", deskripsi: "Memimpin tim", sortOrder: 1 }, { id: "jp-2", kode: "PPK", nama: "PPK", deskripsi: null, sortOrder: 2 }]);
    expect(mocks.jabatanDeleteRows).toEqual([
      { id: "jp-1", kode: "KETUA", nama: "Ketua Tim", deskripsi: "Memimpin tim", sortOrder: 1 },
      { id: "jp-2", kode: "PPK", nama: "PPK", deskripsi: null, sortOrder: 2 },
    ]);
  });

  it("kosong → empty state eksplisit", async () => {
    mocks.listJabatanPenugasan.mockResolvedValue(okv([]));
    const html = await renderPage(JabatanPenugasanPage, {});
    expect(html).toContain("0 jabatan terdaftar");
    expect(html).toContain("Belum ada jabatan penugasan");
    expect(html).toContain("Tambah jabatan pertama (mis. KETUA, PPK).");
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.listJabatanPenugasan.mockResolvedValue({ ok: false, error: new Error("gagal jp") });
    await expect(renderPage(JabatanPenugasanPage, {})).rejects.toThrow("gagal jp");
  });
});

describe("FungsiTimPage (tim-kerja/fungsi)", () => {
  it("guard peran baca HR; PEGAWAI tidak boleh", async () => {
    await renderPage(FungsiTimPage, {});
    const roles = guardRoles(mocks.requirePageRole);
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN"]));
    expect(roles).not.toContain("PEGAWAI");
  });

  it("baris terisi: jumlah, kolom, deskripsi null jadi —, tombol edit/hapus per baris", async () => {
    const html = await renderPage(FungsiTimPage, {});
    expect(html).toContain("2 fungsi terdaftar");
    expect(html).toContain("SOSIAL");
    expect(html).toContain("Sosial");
    expect(html).toContain("Bidang sosial");
    expect(html).toContain(">—<");
    expect(html).toContain("[sheet-fungsi]");
    expect(html).toContain("[hapus-fungsi]");
    expect(mocks.fungsiSheetRows).toEqual([
      undefined,
      { id: "fn-1", kode: "SOSIAL", nama: "Sosial", deskripsi: "Bidang sosial", sortOrder: 1 },
      { id: "fn-2", kode: "PRODUKSI", nama: "Produksi", deskripsi: null, sortOrder: 1 },
    ]);
  });

  it("kosong → empty state eksplisit; error tidak ditelan", async () => {
    mocks.listFungsi.mockResolvedValue(okv([]));
    expect(await renderPage(FungsiTimPage, {})).toContain("Belum ada fungsi tim");

    mocks.listFungsi.mockResolvedValue({ ok: false, error: new Error("gagal fungsi") });
    await expect(renderPage(FungsiTimPage, {})).rejects.toThrow("gagal fungsi");
  });
});

describe("UnitKerjaPage (unit-kerja)", () => {
  it("guard peran baca HR; PEGAWAI tidak boleh", async () => {
    await renderPage(UnitKerjaPage, { searchParams: searchParamsOf() });
    const roles = guardRoles(mocks.requirePageRole);
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN"]));
    expect(roles).not.toContain("PEGAWAI");
  });

  it("tahun valid dipakai; kosong/array/luar rentang jadi undefined", async () => {
    await renderPage(UnitKerjaPage, { searchParams: searchParamsOf({ tahun: "2077" }) });
    expect(mocks.pohonUnit.mock.calls[0][0]).toEqual({ tahun: 2077 });

    await renderPage(UnitKerjaPage, { searchParams: searchParamsOf({ tahun: "  " }) });
    expect(mocks.pohonUnit.mock.calls[1][0]).toEqual({ tahun: undefined });

    await renderPage(UnitKerjaPage, { searchParams: searchParamsOf({ tahun: ["2077"] }) });
    expect(mocks.pohonUnit.mock.calls[2][0]).toEqual({ tahun: undefined });

    await renderPage(UnitKerjaPage, { searchParams: searchParamsOf({ tahun: "1899" }) });
    expect(mocks.pohonUnit.mock.calls[3][0]).toEqual({ tahun: undefined });
  });

  it("pohon terisi: ringkasan di header dan hasil utuh masuk view", async () => {
    const hasil = pohonHasil({
      pohon: [
        {
          id: "satker:s-1",
          kind: "SATKER",
          label: "BPS Provinsi Kaltara",
          keterangan: "6500",
          jumlahPegawai: 2,
          anak: [],
        },
      ],
    });
    mocks.pohonUnit.mockResolvedValue(okv(hasil));
    const html = await renderPage(UnitKerjaPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Unit Kerja");
    expect(html).toContain("2 satker · 5 formasi terisi · 9 pegawai · 1 luar formasi — tahun 2026");
    expect(html).toContain("[pohon-view]");
    expect(mocks.pohonProps.at(-1)).toEqual({ hasil });
  });

  it("pohon kosong → empty state eksplisit", async () => {
    mocks.pohonUnit.mockResolvedValue(
      okv(
        pohonHasil({
          pohon: [],
          ringkasan: { totalSatker: 0, totalFormasi: 0, totalPegawai: 0, totalLuarFormasi: 0 },
        }),
      ),
    );
    const html = await renderPage(UnitKerjaPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Belum ada satker untuk digambarkan");
    expect(html).toContain("Impor ABK atau lengkapi data satker terlebih dahulu.");
    expect(html).not.toContain("[pohon-view]");
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.pohonUnit.mockResolvedValue({ ok: false, error: new Error("gagal pohon") });
    await expect(
      renderPage(UnitKerjaPage, { searchParams: searchParamsOf() }),
    ).rejects.toThrow("gagal pohon");
  });
});
