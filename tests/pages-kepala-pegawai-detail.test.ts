/**
 * /kepala/pegawai/[id] — identitas singkat + panel Riwayat Tim untuk KEPALA.
 * Guard requireScopedPage([KEPALA]); di luar subtree dan id tak ada sama-sama 404;
 * scope kosong memakai scope-empty-state. Composition di-mock; render SSR.
 */

import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { paramsOf, renderPage } from "./helpers/render-page";

const mocks = hoisted(() => ({
  requireScopedPage: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  getDetail: vi.fn(),
  bacaRiwayatTim: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => ({
  requireScopedPage: mocks.requireScopedPage,
  scopeKepalaKosong: (scope: string[] | null) => scope !== null && scope.length === 0,
}));
vi.mock("next/navigation", () => ({
  notFound: mocks.notFound,
  usePathname: () => "/kepala/pegawai/pg-1",
}));
vi.mock("@/application/composition/pegawai", () => ({
  resolveGetDetailPegawaiUseCase: () => ({ execute: mocks.getDetail }),
}));
vi.mock("@/application/composition/riwayat-tim", () => ({
  resolveBacaRiwayatTimPegawaiUseCase: () => ({ execute: mocks.bacaRiwayatTim }),
}));
import KepalaPegawaiDetailPage from "../src/app/(dashboard)/kepala/pegawai/[id]/page";

const props = { params: paramsOf({ id: "pg-1" }) };
const sesiKepala = (scope: string[]) => ({
  session: { user: { id: "u-1", role: "KEPALA", pegawaiId: "pg-kepala" } },
  scope,
});
const detail = (unitKerjaId: string) => ({
  ok: true as const,
  value: {
    pegawai: {
      id: "pg-1",
      namaLengkap: "Sari Dewi",
      nip: "198001012005011001",
      jabatan: "Statistisi Ahli Pertama",
      unitKerjaId,
    },
    unitKerjaNama: "BPS Provinsi Kaltara",
  },
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireScopedPage.mockResolvedValue(sesiKepala(["s-1"]));
  mocks.getDetail.mockResolvedValue(detail("s-1"));
  mocks.bacaRiwayatTim.mockResolvedValue({ ok: true, value: { baris: [], sinkronTerakhir: null } });
});

describe("KepalaPegawaiDetailPage", () => {
  it("guard KEPALA saja; pegawai dalam subtree tampil dengan identitas singkat dan panel riwayat tim", async () => {
    const html = await renderPage(KepalaPegawaiDetailPage, props);
    expect(mocks.requireScopedPage).toHaveBeenCalledWith(["KEPALA"]);
    expect(html).toContain("Sari Dewi");
    expect(html).toContain("198001012005011001");
    expect(html).toContain("Statistisi Ahli Pertama");
    expect(html).toContain("BPS Provinsi Kaltara");
    expect(mocks.bacaRiwayatTim).toHaveBeenCalledWith({
      penampil: { role: "KEPALA", pegawaiId: "pg-kepala", scope: ["s-1"] },
      pegawaiId: "pg-1",
      unitKerjaId: "s-1",
    });
  });

  it("pegawai di luar subtree → 404 tanpa membaca riwayat tim", async () => {
    mocks.getDetail.mockResolvedValue(detail("s-lain"));
    await expect(renderPage(KepalaPegawaiDetailPage, props)).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mocks.bacaRiwayatTim).not.toHaveBeenCalled();
  });

  it("id tidak ada → 404 yang sama", async () => {
    mocks.getDetail.mockResolvedValue({ ok: false, error: new Error("tidak ada") });
    await expect(renderPage(KepalaPegawaiDetailPage, props)).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mocks.notFound).toHaveBeenCalledTimes(1);
  });

  it("scope kosong → empty state eksplisit, tanpa query pegawai", async () => {
    mocks.requireScopedPage.mockResolvedValue(sesiKepala([]));
    const html = await renderPage(KepalaPegawaiDetailPage, props);
    expect(html).toContain("Belum ada data dalam lingkup Anda");
    expect(mocks.getDetail).not.toHaveBeenCalled();
  });
});
