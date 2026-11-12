/**
 * Halaman /tim-kerja (daftar) dan /tim-kerja/[id] (detail): scope KEPALA,
 * 404 di luar scope, tombol tulis hanya untuk ADMIN/SUPER_ADMIN, anggota per
 * satker, anomali, satker di luar cakupan, riwayat. Resolver di-mock; SSR.
 */

import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { paramsOf, renderPage, searchParamsOf } from "./helpers/render-page";

const mocks = hoisted(() => ({
  requireScopedPage: vi.fn(),
  listTim: vi.fn(),
  listFungsi: vi.fn(),
  listJabatan: vi.fn(),
  opsiSatker: vi.fn(),
  getTim: vi.fn(),
  opsiAnggota: vi.fn(),
  listUnit: vi.fn(),
  listRiwayat: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("@/shared/lib/authz", () => ({
  requireScopedPage: mocks.requireScopedPage,
  scopeKepalaKosong: (s: string[] | null) => s !== null && s.length === 0,
}));
vi.mock("next/navigation", () => ({ notFound: mocks.notFound }));
vi.mock("@/application/composition/tim-kerja", () => ({
  resolveListTimKerjaUseCase: () => ({ execute: mocks.listTim }),
  resolveListFungsiTimUseCase: () => ({ execute: mocks.listFungsi }),
  resolveGetTimKerjaUseCase: () => ({ execute: mocks.getTim }),
  resolveOpsiAnggotaTimUseCase: () => ({ execute: mocks.opsiAnggota }),
  resolveListRiwayatTimKerjaUseCase: () => ({ execute: mocks.listRiwayat }),
}));
vi.mock("@/application/composition/jabatan-penugasan", () => ({
  resolveListJabatanPenugasanUseCase: () => ({ execute: mocks.listJabatan }),
}));
vi.mock("@/application/composition/pegawai", () => ({
  resolveOpsiSatkerUseCase: () => ({ execute: mocks.opsiSatker }),
}));
vi.mock("@/application/composition/unit-kerja", () => ({
  resolveListUnitKerjaUseCase: () => ({ execute: mocks.listUnit }),
}));
// Komponen klien (form/drawer/aksi): bukan isi halaman, dan menarik server action.
vi.mock("../src/app/(dashboard)/(kepegawaian)/tim-kerja/tim-filter-bar", () => ({
  TimFilterBar: () => "[filter]",
}));
vi.mock("../src/app/(dashboard)/(kepegawaian)/tim-kerja/tim-form-drawer", () => ({
  TimFormSheet: () => "[form-tim]",
}));
vi.mock("../src/app/(dashboard)/(kepegawaian)/tim-kerja/anggota-drawer", () => ({
  AnggotaDrawer: () => "[drawer-anggota]",
}));
vi.mock("../src/app/(dashboard)/(kepegawaian)/tim-kerja/anggota-row-actions", () => ({
  AnggotaRowActions: () => "[aksi-anggota]",
}));

import TimKerjaPage from "../src/app/(dashboard)/(kepegawaian)/tim-kerja/page";
import TimKerjaDetailPage from "../src/app/(dashboard)/(kepegawaian)/tim-kerja/[id]/page";
import { NotFoundError } from "../src/core/errors/domain-error";

const okv = <T>(value: T) => ({ ok: true as const, value });
const sesi = (role: string, scope: string[] | null = null) => ({
  session: { user: { id: "u-1", role } },
  scope,
});

const tim = (over: Record<string, unknown> = {}) => ({
  id: "tim-1",
  nama: "Tim Survei",
  fungsiTimId: "fn-1",
  deskripsi: null,
  berlakuPadaJenisSatker: ["PROVINSI"],
  jabatanPenugasanIds: ["jp-1", "jp-tak-dikenal"],
  tglMulai: null,
  tglSelesai: null,
  ...over,
});

const anggota = (id: string, unitKerjaId: string, over: Record<string, unknown> = {}) => ({
  keanggotaan: {
    id,
    unitKerjaId,
    jabatanPenugasanId: "jp-1",
    tglMulai: new Date("2026-01-15T00:00:00Z"),
    tglSelesai: null,
  },
  pegawai: { id: `pg-${id}`, nama: `Pegawai ${id}`, nip: `NIP-${id}` },
  anomali: [],
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireScopedPage.mockResolvedValue(sesi("ADMIN"));
  mocks.listFungsi.mockResolvedValue(okv([{ id: "fn-1", kode: "F1", nama: "Fungsi Satu" }]));
  mocks.listJabatan.mockResolvedValue(okv([{ id: "jp-1", kode: "KT", nama: "Ketua Tim" }]));
  mocks.opsiSatker.mockResolvedValue(okv({ satker: [{ id: "s-1", nama: "BPS Provinsi" }] }));
  mocks.listTim.mockResolvedValue(
    okv({
      total: 1,
      rows: [{ tim: tim(), ringkasan: { anggotaTotal: 7 } }],
    }),
  );
  mocks.getTim.mockResolvedValue(okv({ tim: tim(), anggota: [anggota("a1", "s-1")] }));
  mocks.opsiAnggota.mockResolvedValue(okv({ pegawai: [] }));
  mocks.listUnit.mockResolvedValue(
    okv({
      data: [
        { id: "s-1", parentId: null, name: "BPS Provinsi", jenisSatker: "PROVINSI", kodeBps: "6500" },
        { id: "s-2", parentId: null, name: "BPS Kota", jenisSatker: "KOTA", kodeBps: "6571" },
        { id: "s-3", parentId: null, name: "BPS Kosong", jenisSatker: "PROVINSI", kodeBps: "6599" },
      ],
    }),
  );
  mocks.listRiwayat.mockResolvedValue(okv({ rows: [] }));
});

describe("TimKerjaPage (daftar)", () => {
  it("guard dipanggil dengan peran dashboard (PEGAWAI tidak termasuk)", async () => {
    await renderPage(TimKerjaPage, { searchParams: searchParamsOf() });
    const roles = mocks.requireScopedPage.mock.calls[0][0] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "KEPALA"]));
    expect(roles).not.toContain("PEGAWAI");
  });

  it("scope KEPALA kosong → empty state eksplisit, use case tidak dipanggil", async () => {
    mocks.requireScopedPage.mockResolvedValue(sesi("KEPALA", []));
    const html = await renderPage(TimKerjaPage, { searchParams: searchParamsOf() });
    expect(html).toContain("Belum ada data dalam lingkup Anda");
    expect(mocks.listTim).not.toHaveBeenCalled();
  });

  it("baris tim: nama, tautan detail, fungsi, cakupan, jumlah anggota, slot (id tak dikenal jatuh ke id)", async () => {
    const html = await renderPage(TimKerjaPage, { searchParams: searchParamsOf() });
    expect(html).toContain("1 tim terdaftar");
    expect(html).toContain('href="/tim-kerja/tim-1"');
    expect(html).toContain("Tim Survei");
    expect(html).toContain("Fungsi Satu");
    expect(html).toContain("Provinsi");
    expect(html).toContain(">7<");
    expect(html).toContain("Ketua Tim, jp-tak-dikenal");
  });

  it("ADMIN/SUPER_ADMIN melihat form tambah; KEPALA tidak", async () => {
    expect(await renderPage(TimKerjaPage, { searchParams: searchParamsOf() })).toContain("[form-tim]");
    mocks.requireScopedPage.mockResolvedValue(sesi("KEPALA", ["s-1"]));
    expect(await renderPage(TimKerjaPage, { searchParams: searchParamsOf() })).not.toContain(
      "[form-tim]",
    );
  });

  it("scope KEPALA diteruskan ke use case; scope null menjadi undefined", async () => {
    mocks.requireScopedPage.mockResolvedValue(sesi("KEPALA", ["s-1"]));
    await renderPage(TimKerjaPage, { searchParams: searchParamsOf() });
    expect(mocks.listTim.mock.calls[0][0].unitKerjaIds).toEqual(["s-1"]);
    mocks.requireScopedPage.mockResolvedValue(sesi("ADMIN", null));
    await renderPage(TimKerjaPage, { searchParams: searchParamsOf() });
    expect(mocks.listTim.mock.calls[1][0].unitKerjaIds).toBeUndefined();
  });

  it("filter query: dipangkas, jenisSatker tak valid dibuang, page minimal 1", async () => {
    await renderPage(TimKerjaPage, {
      searchParams: searchParamsOf({
        q: "  survei ",
        unitKerjaId: "s-1",
        fungsiTimId: "fn-1",
        jenisSatker: "LUAR",
        page: "-3",
      }),
    });
    expect(mocks.listTim).toHaveBeenCalledWith(
      expect.objectContaining({
        search: "survei",
        unitKerjaId: "s-1",
        fungsiTimId: "fn-1",
        jenisSatker: undefined,
        page: 1,
        take: 20,
      }),
    );
    await renderPage(TimKerjaPage, {
      searchParams: searchParamsOf({ jenisSatker: "KOTA", page: "abc" }),
    });
    expect(mocks.listTim.mock.calls[1][0]).toMatchObject({ jenisSatker: "KOTA", page: 1 });
  });

  it("hasil kosong → pesan kosong; banyak halaman → tautan halaman membawa filter", async () => {
    mocks.listTim.mockResolvedValue(okv({ total: 0, rows: [] }));
    expect(await renderPage(TimKerjaPage, { searchParams: searchParamsOf() })).toContain(
      "Tidak ada tim yang cocok",
    );

    mocks.listTim.mockResolvedValue(
      okv({ total: 45, rows: [{ tim: tim(), ringkasan: { anggotaTotal: 1 } }] }),
    );
    const html = await renderPage(TimKerjaPage, {
      searchParams: searchParamsOf({ q: "a", unitKerjaId: "s-1", fungsiTimId: "fn-1", jenisSatker: "KOTA" }),
    });
    expect(html).toContain("page=2");
    expect(html).toContain("q=a");
  });

  it("error domain dari use case tidak ditelan", async () => {
    mocks.listTim.mockResolvedValue({ ok: false, error: new Error("gagal daftar tim") });
    await expect(renderPage(TimKerjaPage, { searchParams: searchParamsOf() })).rejects.toThrow(
      "gagal daftar tim",
    );
  });
});

describe("TimKerjaDetailPage", () => {
  const props = () => ({ params: paramsOf({ id: "tim-1" }) });

  it("tim di luar scope/tidak ada (NotFoundError) → 404, error lain dilempar ulang", async () => {
    mocks.getTim.mockResolvedValue({ ok: false, error: new NotFoundError("TimKerja", "tim-1") });
    await expect(renderPage(TimKerjaDetailPage, props())).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mocks.notFound).toHaveBeenCalledTimes(1);

    mocks.getTim.mockResolvedValue({ ok: false, error: new Error("db mati") });
    await expect(renderPage(TimKerjaDetailPage, props())).rejects.toThrow("db mati");
  });

  it("scope KEPALA diteruskan ke use case detail", async () => {
    mocks.requireScopedPage.mockResolvedValue(sesi("KEPALA", ["s-1"]));
    await renderPage(TimKerjaDetailPage, props());
    expect(mocks.getTim).toHaveBeenCalledWith({ id: "tim-1", unitKerjaIds: ["s-1"] });
  });

  it("header: nama, fungsi, cakupan, masa aktif tak terbatas, slot; ADMIN melihat form dan drawer", async () => {
    const html = await renderPage(TimKerjaDetailPage, props());
    expect(html).toContain("Tim Survei");
    expect(html).toContain("F1 — Fungsi Satu");
    expect(html).toContain("Tidak terbatas");
    expect(html).toContain("Ketua Tim, jp-tak-dikenal");
    expect(html).toContain("[form-tim]");
    expect(html).toContain("[drawer-anggota]");
    expect(html).toContain("[aksi-anggota]");
  });

  it("KEPALA hanya membaca: tanpa form, drawer, kolom Aksi", async () => {
    mocks.requireScopedPage.mockResolvedValue(sesi("KEPALA", ["s-1"]));
    const html = await renderPage(TimKerjaDetailPage, props());
    expect(html).not.toContain("[form-tim]");
    expect(html).not.toContain("[drawer-anggota]");
    expect(html).not.toContain("[aksi-anggota]");
    expect(html).not.toContain(">Aksi<");
  });

  it("tanpa fungsi dan masa aktif terbatas dirender apa adanya", async () => {
    mocks.getTim.mockResolvedValue(
      okv({
        tim: tim({
          fungsiTimId: null,
          tglMulai: new Date("2026-01-01T00:00:00Z"),
          tglSelesai: new Date("2026-06-30T00:00:00Z"),
          jabatanPenugasanIds: [],
        }),
        anggota: [],
      }),
    );
    const html = await renderPage(TimKerjaDetailPage, props());
    expect(html).toContain("Tanpa fungsi");
    expect(html).toContain("2026-01-01 – 2026-06-30");
    expect(html).toContain("—"); // slot kosong
  });

  it("satker dalam cakupan: yang berisi menampilkan anggota + NIP, yang kosong 'Belum diisi'; satker lain jenis tidak muncul", async () => {
    const html = await renderPage(TimKerjaDetailPage, props());
    expect(html).toContain("BPS Provinsi");
    expect(html).toContain("Pegawai a1");
    expect(html).toContain("NIP-a1");
    expect(html).toContain("2026-01-15");
    expect(html).toContain("BPS Kosong");
    expect(html).toContain("Belum diisi");
    expect(html).not.toContain("BPS Kota");
  });

  it("anggota di satker luar cakupan tetap tampil dengan peringatan", async () => {
    mocks.getTim.mockResolvedValue(okv({ tim: tim(), anggota: [anggota("a2", "s-2")] }));
    const html = await renderPage(TimKerjaDetailPage, props());
    expect(html).toContain("BPS Kota");
    expect(html).toContain("Masih aktif di luar cakupan");
    expect(html).toContain("Pegawai a2");
  });

  it("anomali dan pegawai terhapus dirender; kode anomali tak dikenal memakai kodenya", async () => {
    mocks.getTim.mockResolvedValue(
      okv({
        tim: tim(),
        anggota: [
          anggota("a3", "s-1", { anomali: [{ kode: "PEGAWAI_TIDAK_AKTIF" }, { kode: "KODE_BARU" }] }),
          anggota("a4", "s-1", { pegawai: null }),
        ],
      }),
    );
    const html = await renderPage(TimKerjaDetailPage, props());
    expect(html).toContain("Tidak aktif");
    expect(html).toContain("KODE_BARU");
    expect(html).toContain("pegawai dihapus");
  });

  it("riwayat kosong → pesan; riwayat terisi dibatasi scope KEPALA", async () => {
    expect(await renderPage(TimKerjaDetailPage, props())).toContain("Belum ada riwayat.");

    const riwayat = (id: string, unitKerjaId: string, nama: string, selesai: Date | null) => ({
      keanggotaan: {
        id,
        unitKerjaId,
        tglMulai: new Date("2026-02-01T00:00:00Z"),
        tglSelesai: selesai,
      },
      pegawaiNama: nama,
      satkerNama: "Satker",
      jabatanPenugasanNama: "Ketua Tim",
    });
    mocks.listRiwayat.mockResolvedValue(
      okv({
        rows: [
          riwayat("r1", "s-1", "Dalam Scope", null),
          riwayat("r2", "s-2", "Luar Scope", new Date("2026-03-01T00:00:00Z")),
        ],
      }),
    );
    mocks.requireScopedPage.mockResolvedValue(sesi("KEPALA", ["s-1"]));
    const kepala = await renderPage(TimKerjaDetailPage, props());
    expect(kepala).toContain("Dalam Scope");
    expect(kepala).toContain("sekarang");
    expect(kepala).not.toContain("Luar Scope");

    mocks.requireScopedPage.mockResolvedValue(sesi("ADMIN", null));
    const admin = await renderPage(TimKerjaDetailPage, props());
    expect(admin).toContain("Luar Scope");
    expect(admin).toContain("2026-02-01 – 2026-03-01");
  });
});
