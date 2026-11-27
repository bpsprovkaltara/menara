/** Halaman status sinkronisasi tim (Server Component): guard peran, belum dikonfigurasi, hasil terakhir. */
import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { renderPage } from "./helpers/render-page";

const mocks = hoisted(() => ({ requirePageRole: vi.fn(), status: vi.fn() }));

vi.mock("@/shared/lib/authz", () => ({ requirePageRole: mocks.requirePageRole }));
vi.mock("@/application/composition/kinara-tim-sync", () => ({
  resolveBacaStatusSinkronTimUseCase: () => ({ execute: mocks.status }),
}));
vi.mock("../src/app/(dashboard)/sistem/sinkronisasi-tim/sinkronkan-button", () => ({
  SinkronkanButton: ({ disabled }: { disabled: boolean }) => `[tombol:${disabled ? "mati" : "aktif"}]`,
}));

import SinkronisasiTimPage from "../src/app/(dashboard)/sistem/sinkronisasi-tim/page";

const dasar = {
  dikonfigurasi: true, status: "IDLE", cursor: null, lastSuccessAt: null, lastFailureAt: null,
  lastFailureMessage: null, summary: null, totalBaris: 0, belumCocok: 0,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePageRole.mockResolvedValue({ user: { id: "u", role: "ADMIN" } });
});

describe("/sistem/sinkronisasi-tim", () => {
  it("menolak lewat guard peran sebelum membaca data", async () => {
    mocks.requirePageRole.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(renderPage(SinkronisasiTimPage)).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.status).not.toHaveBeenCalled();
  });

  it("menyatakan belum dikonfigurasi dan mematikan tombol", async () => {
    mocks.status.mockResolvedValue({ ok: true, value: { ...dasar, dikonfigurasi: false } });
    const html = await renderPage(SinkronisasiTimPage);
    expect(html).toContain("Sinkronisasi belum dikonfigurasi.");
    expect(html).toContain("[tombol:mati]");
    expect(html).toContain("Belum pernah berjalan");
  });

  it("menampilkan waktu berhasil/gagal, pesan gagal, dan jumlah belum cocok", async () => {
    mocks.status.mockResolvedValue({
      ok: true,
      value: {
        ...dasar, status: "FAILED", lastSuccessAt: new Date("2026-11-20T01:00:00Z"), lastFailureAt: new Date("2026-11-21T01:00:00Z"),
        lastFailureMessage: "Kinara tidak terjangkau.", totalBaris: 12, belumCocok: 3,
        summary: { halaman: 1, baris: 12, belumCocok: 3, dihapus: 2, selesaiPada: "2026-11-20T01:00:00.000Z" },
      },
    });
    const html = await renderPage(SinkronisasiTimPage);
    expect(html).not.toContain("belum dikonfigurasi");
    expect(html).toContain("[tombol:aktif]");
    expect(html).toContain("Kinara tidak terjangkau.");
    expect(html).toContain("WITA");
    expect(html).toContain("12");
    expect(html).toContain("2 dihapus");
  });
});
