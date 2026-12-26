/**
 * Halaman /perencanaan (grup B2a) — Server Component: guard peran, scope
 * KEPALA (antrean), parsing tahun/searchParams, 404 formasi, redirect lama
 * /formasi → peta jabatan, katalog jabatan. Resolver di-mock; render SSR.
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
  permanentRedirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  getKebutuhan: vi.fn(),
  getPenugasan: vi.fn(),
  antrean: vi.fn(),
  listKatalog: vi.fn(),
  kebutuhanProps: [] as Array<Record<string, unknown>>,
  penugasanProps: [] as Array<Record<string, unknown>>,
  katalogProps: [] as Array<Record<string, unknown>>,
}));

vi.mock("@/shared/lib/authz", () => ({
  requirePageRole: mocks.requirePageRole,
  requireScopedPage: mocks.requireScopedPage,
  scopeKepalaKosong: (s: string[] | null) => s !== null && s.length === 0,
}));
vi.mock("next/navigation", () => ({
  notFound: mocks.notFound,
  permanentRedirect: mocks.permanentRedirect,
}));
vi.mock("@/application/composition/perencanaan", () => ({
  resolveGetKebutuhanFormDataUseCase: () => ({ execute: mocks.getKebutuhan }),
  resolveGetPenugasanFormDataUseCase: () => ({ execute: mocks.getPenugasan }),
}));
vi.mock("@/application/composition/penugasan-jabatan", () => ({
  resolveAntreanBelumDitempatkanUseCase: () => ({ execute: mocks.antrean }),
}));
vi.mock("@/application/composition/jabatan", () => ({
  resolveListKatalogJabatanUseCase: () => ({ execute: mocks.listKatalog }),
}));
// Komponen klien (form, view interaktif): di-stub, props direkam untuk assert.
vi.mock("../src/app/(dashboard)/perencanaan/formasi/[id]/kebutuhan/kebutuhan-form", () => ({
  KebutuhanForm: (props: Record<string, unknown>) => {
    mocks.kebutuhanProps.push(props);
    return "[kebutuhan-form]";
  },
}));
vi.mock("../src/app/(dashboard)/perencanaan/formasi/[id]/penugasan/penugasan-form", () => ({
  PenugasanForm: (props: Record<string, unknown>) => {
    mocks.penugasanProps.push(props);
    return "[penugasan-form]";
  },
}));
vi.mock("../src/app/(dashboard)/perencanaan/jabatan/katalog-jabatan-view", () => ({
  KatalogJabatanView: (props: Record<string, unknown>) => {
    mocks.katalogProps.push(props);
    return "[katalog-view]";
  },
}));
vi.mock("@/presentation/components/import/workbook-import-dialog", () => ({
  WorkbookImportDialog: () => "[import]",
}));
vi.mock("@/presentation/components/layout/set-breadcrumb-label", () => ({
  SetBreadcrumbLabel: ({ label }: { label: string }) => `[crumb:${label}]`,
}));

import KebutuhanPage from "../src/app/(dashboard)/perencanaan/formasi/[id]/kebutuhan/page";
import PenugasanPage from "../src/app/(dashboard)/perencanaan/formasi/[id]/penugasan/page";
import AntreanPage from "../src/app/(dashboard)/perencanaan/antrean/page";
import FormasiListPage from "../src/app/(dashboard)/perencanaan/formasi/page";
import KatalogJabatanPage from "../src/app/(dashboard)/perencanaan/jabatan/page";

const okv = <T>(value: T) => ({ ok: true as const, value });

const sesi = (role: string, scope: string[] | null = null) => ({
  session: { user: { id: "u-1", role } },
  scope,
});

const formasiHeader = {
  id: "f-1",
  satkerId: "s-1",
  jabatanId: "j-1",
  satkerNama: "BPS Provinsi Kaltara",
  satkerKodeBps: "6500",
  jabatanNama: "Statistisi Ahli Pertama",
  jenisJabatan: "FUNGSIONAL",
  jenjangNama: "Ahli Pertama",
};

const barisAntrean = (
  id: string,
  alasan: "ADA_KURSI_KOSONG" | "TANPA_KURSI_KOSONG" | "JABATAN_TIDAK_DIKENAL",
  over: Record<string, unknown> = {},
) => ({
  pegawaiId: `pg-${id}`,
  namaLengkap: `Pegawai ${id}`,
  nip: `NIP-${id}`,
  jabatanSumber: "Statistisi",
  jabatanId: alasan === "JABATAN_TIDAK_DIKENAL" ? null : "j-1",
  satkerId: "s-1",
  satkerNama: "BPS Provinsi Kaltara",
  alasan,
  kursiKosong: 0,
  ...over,
});

const katalogRow = (over: Record<string, unknown> = {}) => ({
  id: "j-1",
  nama: "Statistisi Ahli Pertama",
  rumpun: "Statistisi",
  jenisJabatan: "FUNGSIONAL",
  jenjangJabatan: "Ahli Pertama",
  pimpinanUnit: false,
  digantikanOleh: null,
  aktif: true,
  jumlahFormasi: 3,
  jumlahPegawai: 2,
  alias: [{ id: "al-1", alias: "Statistisi", sumber: "manual" }],
  ...over,
});

const guardRoles = (mock: ReturnType<typeof vi.fn>) => mock.mock.calls[0][0] as string[];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePageRole.mockResolvedValue(sesi("ADMIN"));
  mocks.requireScopedPage.mockResolvedValue(sesi("ADMIN"));
  mocks.getKebutuhan.mockResolvedValue(
    okv({
      formasi: formasiHeader,
      jenjangOptions: [
        { id: "jn-1", nama: "Ahli Pertama" },
        { id: "jn-2", nama: "Ahli Muda" },
      ],
      existing: null,
    }),
  );
  mocks.getPenugasan.mockResolvedValue(
    okv({
      formasi: formasiHeader,
      pegawaiOptions: [{ id: "pg-1", namaLengkap: "Sari Dewi", nip: "NIP-1" }],
    }),
  );
  mocks.antrean.mockResolvedValue(
    okv({
      baris: [],
      ringkasan: { ADA_KURSI_KOSONG: 0, TANPA_KURSI_KOSONG: 0, JABATAN_TIDAK_DIKENAL: 0 },
    }),
  );
  mocks.listKatalog.mockResolvedValue(
    okv([
      katalogRow(),
      katalogRow({
        id: "j-2",
        nama: "Pranata Komputer Ahli Muda",
        aktif: false,
        alias: [
          { id: "al-2", alias: "Pranata Komputer", sumber: "manual" },
          { id: "al-3", alias: "PK Muda", sumber: "abk" },
        ],
      }),
    ]),
  );
});

describe("KebutuhanPage (formasi/[id]/kebutuhan)", () => {
  const props = (tahun?: string | string[]) => ({
    params: paramsOf({ id: "f-1" }),
    searchParams: searchParamsOf(tahun === undefined ? {} : { tahun }),
  });

  it("guard peran baca HR: tanpa KEPALA dan PEGAWAI", async () => {
    await renderPage(KebutuhanPage, props());
    const roles = guardRoles(mocks.requirePageRole);
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN"]));
    expect(roles).not.toContain("KEPALA");
    expect(roles).not.toContain("PEGAWAI");
  });

  it("guard menolak → halaman berhenti sebelum use case", async () => {
    mocks.requirePageRole.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(renderPage(KebutuhanPage, props())).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.getKebutuhan).not.toHaveBeenCalled();
  });

  it("tahun valid dari query dipakai; tak valid/aneh jatuh ke tahun berjalan", async () => {
    await renderPage(KebutuhanPage, props("2077"));
    expect(mocks.getKebutuhan.mock.calls[0][0]).toEqual({ formasiId: "f-1", tahun: 2077 });

    const kini = new Date().getFullYear();
    await renderPage(KebutuhanPage, props("1999"));
    expect(mocks.getKebutuhan.mock.calls[1][0].tahun).toBe(kini);
    await renderPage(KebutuhanPage, props("abc"));
    expect(mocks.getKebutuhan.mock.calls[2][0].tahun).toBe(kini);
    await renderPage(KebutuhanPage, props(["2077"]));
    expect(mocks.getKebutuhan.mock.calls[3][0].tahun).toBe(kini);
  });

  it("formasi tidak ada → 404", async () => {
    mocks.getKebutuhan.mockResolvedValue(
      okv({ formasi: null, jenjangOptions: [], existing: null }),
    );
    await expect(renderPage(KebutuhanPage, props())).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mocks.notFound).toHaveBeenCalledTimes(1);
  });

  it("tanpa kebutuhan tersimpan → default nol dan detil kosong, opsi jenjang diteruskan", async () => {
    const html = await renderPage(KebutuhanPage, props("2077"));
    expect(html).toContain("[crumb:Statistisi Ahli Pertama]");
    expect(html).toContain("Set Kebutuhan Tahunan");
    expect(html).toContain("BPS Provinsi Kaltara");
    expect(html).toContain("[kebutuhan-form]");
    expect(mocks.kebutuhanProps.at(-1)).toEqual({
      formasiId: "f-1",
      jenjangOptions: [
        { id: "jn-1", nama: "Ahli Pertama" },
        { id: "jn-2", nama: "Ahli Muda" },
      ],
      defaults: { tahun: 2077, kebutuhan: 0, detail: [] },
    });
  });

  it("kebutuhan tersimpan diprefill penuh, termasuk detil per jenjang", async () => {
    mocks.getKebutuhan.mockResolvedValue(
      okv({
        formasi: formasiHeader,
        jenjangOptions: [],
        existing: {
          tahun: 2077,
          kebutuhan: 4,
          detail: [
            { jenjangJabatanId: "jn-1", jumlah: 3 },
            { jenjangJabatanId: "jn-2", jumlah: 1 },
          ],
        },
      }),
    );
    await renderPage(KebutuhanPage, props("2077"));
    expect(mocks.kebutuhanProps.at(-1)).toEqual({
      formasiId: "f-1",
      jenjangOptions: [],
      defaults: {
        tahun: 2077,
        kebutuhan: 4,
        detail: [
          { jenjangJabatanId: "jn-1", jumlah: 3 },
          { jenjangJabatanId: "jn-2", jumlah: 1 },
        ],
      },
    });
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.getKebutuhan.mockResolvedValue({ ok: false, error: new Error("gagal form data") });
    await expect(renderPage(KebutuhanPage, props())).rejects.toThrow("gagal form data");
  });
});

describe("AntreanPage (perencanaan/antrean)", () => {
  it("guard peran dashboard: KEPALA ikut, PEGAWAI tidak", async () => {
    await renderPage(AntreanPage, {});
    const roles = guardRoles(mocks.requireScopedPage);
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "KEPALA"]));
    expect(roles).not.toContain("PEGAWAI");
  });

  it("scope KEPALA kosong → empty state eksplisit, use case tidak dipanggil", async () => {
    mocks.requireScopedPage.mockResolvedValue(sesi("KEPALA", []));
    const html = await renderPage(AntreanPage, {});
    expect(html).toContain("Belum ada data dalam lingkup Anda");
    expect(mocks.antrean).not.toHaveBeenCalled();
  });

  it("scope KEPALA diteruskan; scope null (non-KEPALA) diteruskan apa adanya", async () => {
    mocks.requireScopedPage.mockResolvedValue(sesi("KEPALA", ["s-1", "s-2"]));
    await renderPage(AntreanPage, {});
    expect(mocks.antrean).toHaveBeenCalledWith({ satkerIds: ["s-1", "s-2"] });

    mocks.requireScopedPage.mockResolvedValue(sesi("ADMIN", null));
    await renderPage(AntreanPage, {});
    expect(mocks.antrean.mock.calls[1][0]).toEqual({ satkerIds: null });
  });

  it("antrean terisi: ringkasan per sebab, baris, tautan aksi per alasan", async () => {
    mocks.antrean.mockResolvedValue(
      okv({
        baris: [
          barisAntrean("a1", "ADA_KURSI_KOSONG", { kursiKosong: 2 }),
          barisAntrean("a2", "TANPA_KURSI_KOSONG"),
          barisAntrean("a3", "JABATAN_TIDAK_DIKENAL", { jabatanSumber: "Staf Umum" }),
        ],
        ringkasan: { ADA_KURSI_KOSONG: 1, TANPA_KURSI_KOSONG: 1, JABATAN_TIDAK_DIKENAL: 1 },
      }),
    );
    const html = await renderPage(AntreanPage, {});
    expect(html).toContain("3 pegawai aktif belum punya penugasan ke formasi mana pun");
    expect(html).toContain("Ada kursi kosong");
    expect(html).toContain("Kursi penuh / belum ada");
    expect(html).toContain("Jabatan belum dikenali");
    expect(html).toContain(">1<");
    expect(html).toContain("Pegawai a1");
    expect(html).toContain("2 kursi cocok masih kosong");
    expect(html).toContain('href="/perencanaan/penempatan?satkerId=s-1"');
    expect(html).toContain("Buka papan penempatan");
    expect(html).toContain("Buka katalog");
    expect(html).toContain('href="/perencanaan/jabatan"');
    expect(html).toContain("Staf Umum");
    expect(html).toContain("Kursi per satker");
  });

  it("KEPALA: baca saja, tanpa tautan papan/katalog yang khusus admin dan tanpa tab saudara", async () => {
    mocks.requireScopedPage.mockResolvedValue(sesi("KEPALA", ["s-1"]));
    mocks.antrean.mockResolvedValue(
      okv({
        baris: [
          barisAntrean("a1", "ADA_KURSI_KOSONG", { kursiKosong: 2 }),
          barisAntrean("a3", "JABATAN_TIDAK_DIKENAL"),
        ],
        ringkasan: { ADA_KURSI_KOSONG: 1, TANPA_KURSI_KOSONG: 0, JABATAN_TIDAK_DIKENAL: 1 },
      }),
    );
    const html = await renderPage(AntreanPage, {});
    expect(html).toContain("Pegawai a1");
    expect(html).toContain("Ditindaklanjuti admin");
    expect(html).not.toContain("/perencanaan/penempatan");
    expect(html).not.toContain('href="/perencanaan/jabatan"');
    expect(html).not.toContain("Kursi per satker");
  });

  it("antrean kosong → empty state sukses", async () => {
    const html = await renderPage(AntreanPage, {});
    expect(html).toContain("0 pegawai aktif belum punya penugasan ke formasi mana pun");
    expect(html).toContain("Tidak ada antrean");
    expect(html).toContain("Semua pegawai aktif sudah punya penugasan ke formasi.");
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.antrean.mockResolvedValue({ ok: false, error: new Error("gagal antrean") });
    await expect(renderPage(AntreanPage, {})).rejects.toThrow("gagal antrean");
  });
});

describe("FormasiListPage (redirect lama /perencanaan/formasi)", () => {
  it("guard peran baca HR sebelum redirect; PEGAWAI tidak boleh", async () => {
    await expect(
      renderPage(FormasiListPage, { searchParams: searchParamsOf() }),
    ).rejects.toThrow("NEXT_REDIRECT:/perencanaan/peta-jabatan");
    const roles = guardRoles(mocks.requirePageRole);
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN"]));
    expect(roles).not.toContain("PEGAWAI");
  });

  it("tanpa filter → redirect polos ke peta jabatan", async () => {
    await expect(
      renderPage(FormasiListPage, { searchParams: searchParamsOf() }),
    ).rejects.toThrow("NEXT_REDIRECT:/perencanaan/peta-jabatan");
    expect(mocks.permanentRedirect).toHaveBeenCalledWith("/perencanaan/peta-jabatan");
  });

  it("filter sejenis diteruskan dipangkas; kosong/array dan page dibuang", async () => {
    await expect(
      renderPage(
        FormasiListPage,
        {
          searchParams: searchParamsOf({
            search: "  ahli  ",
            satkerId: "   ",
            jenisJabatan: "FUNGSIONAL",
            page: "9",
            q: ["aneh"],
          }),
        },
      ),
    ).rejects.toThrow(
      "NEXT_REDIRECT:/perencanaan/peta-jabatan?search=ahli&jenisJabatan=FUNGSIONAL",
    );
  });

  it("guard menolak → redirect tidak terjadi", async () => {
    mocks.requirePageRole.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(
      renderPage(FormasiListPage, { searchParams: searchParamsOf() }),
    ).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.permanentRedirect).not.toHaveBeenCalled();
  });
});

describe("KatalogJabatanPage (perencanaan/jabatan)", () => {
  it("guard peran baca HR; PEGAWAI tidak boleh", async () => {
    await renderPage(KatalogJabatanPage, { searchParams: searchParamsOf() });
    const roles = guardRoles(mocks.requirePageRole);
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN"]));
    expect(roles).not.toContain("KEPALA");
    expect(roles).not.toContain("PEGAWAI");
  });

  it("pencarian dipangkas; kosong/array jadi undefined", async () => {
    await renderPage(KatalogJabatanPage, {
      searchParams: searchParamsOf({ search: "  stat  " }),
    });
    expect(mocks.listKatalog).toHaveBeenCalledWith({ search: "stat" });

    await renderPage(KatalogJabatanPage, { searchParams: searchParamsOf({ search: "   " }) });
    expect(mocks.listKatalog.mock.calls[1][0]).toEqual({ search: undefined });

    await renderPage(KatalogJabatanPage, {
      searchParams: searchParamsOf({ search: ["stat"] }),
    });
    expect(mocks.listKatalog.mock.calls[2][0]).toEqual({ search: undefined });
  });

  it("daftar terisi: ringkasan jumlah, alias, nonaktif; daftar & pencarian masuk view", async () => {
    const html = await renderPage(KatalogJabatanPage, {
      searchParams: searchParamsOf({ search: "stat" }),
    });
    expect(html).toContain('<h1 class="sr-only">Katalog Jabatan</h1>');
    expect(html).toContain("[katalog-view]");
    // Sistem › Referensi ABK: tab katalog/pemetaan nama + Import ABK.
    expect(html).toContain('href="/perencanaan/pemetaan-nama"');
    expect(html).toContain("[import]");
    expect(mocks.katalogProps.at(-1)?.summary).toBe("2 jabatan · 3 ejaan alternatif · 1 nonaktif");
    expect(mocks.katalogProps.at(-1)?.daftar).toHaveLength(2);
    expect(mocks.katalogProps.at(-1)?.search).toBe("stat");
  });

  it("tanpa jabatan nonaktif → deskripsi tanpa potongan nonaktif", async () => {
    mocks.listKatalog.mockResolvedValue(okv([katalogRow()]));
    const html = await renderPage(KatalogJabatanPage, { searchParams: searchParamsOf() });
    expect(html).toContain("[katalog-view]");
    expect(mocks.katalogProps.at(-1)?.summary).toBe("1 jabatan · 1 ejaan alternatif");
  });

  it("kosong tetap merender view (tombol Tambah tetap ada); pencarian diteruskan", async () => {
    mocks.listKatalog.mockResolvedValue(okv([]));
    const dengan = await renderPage(KatalogJabatanPage, {
      searchParams: searchParamsOf({ search: "zzz" }),
    });
    expect(dengan).toContain("[katalog-view]");
    expect(mocks.katalogProps.at(-1)).toMatchObject({ daftar: [], search: "zzz", summary: "0 jabatan · 0 ejaan alternatif" });

    await renderPage(KatalogJabatanPage, { searchParams: searchParamsOf() });
    expect(mocks.katalogProps.at(-1)).toMatchObject({ daftar: [], search: "" });
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.listKatalog.mockResolvedValue({ ok: false, error: new Error("gagal katalog") });
    await expect(
      renderPage(KatalogJabatanPage, { searchParams: searchParamsOf() }),
    ).rejects.toThrow("gagal katalog");
  });
});

describe("PenugasanPage (formasi/[id]/penugasan)", () => {
  const props = { params: paramsOf({ id: "f-1" }) };

  it("guard peran baca HR; PEGAWAI tidak boleh", async () => {
    await renderPage(PenugasanPage, props);
    const roles = guardRoles(mocks.requirePageRole);
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN"]));
    expect(roles).not.toContain("PEGAWAI");
  });

  it("formasi tidak ada → 404", async () => {
    mocks.getPenugasan.mockResolvedValue(okv({ formasi: null, pegawaiOptions: [] }));
    await expect(renderPage(PenugasanPage, props)).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mocks.notFound).toHaveBeenCalledTimes(1);
  });

  it("formasi terisi: header satker, opsi pegawai dipetakan ke {id, nama, nip}", async () => {
    const html = await renderPage(PenugasanPage, props);
    expect(html).toContain("[crumb:Statistisi Ahli Pertama]");
    expect(html).toContain("Tambah Penugasan");
    expect(html).toContain("BPS Provinsi Kaltara");
    expect(html).toContain("[penugasan-form]");
    expect(mocks.penugasanProps.at(-1)).toEqual({
      formasiId: "f-1",
      pegawaiOptions: [{ id: "pg-1", nama: "Sari Dewi", nip: "NIP-1" }],
    });
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.getPenugasan.mockResolvedValue({ ok: false, error: new Error("gagal penugasan") });
    await expect(renderPage(PenugasanPage, props)).rejects.toThrow("gagal penugasan");
  });
});
