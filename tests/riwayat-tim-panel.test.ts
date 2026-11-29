/** Panel riwayat tim (server): penampil dan target diteruskan ke use case; galat tidak bocor. */
import { beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { renderPage } from "./helpers/render-page";

const mocks = hoisted(() => ({ baca: vi.fn() }));
vi.mock("@/application/composition/riwayat-tim", () => ({
  resolveBacaRiwayatTimPegawaiUseCase: () => ({ execute: mocks.baca }),
}));

import { PanelData } from "../src/app/(dashboard)/riwayat-tim-panel";

const props = { penampil: { role: "ADMIN", pegawaiId: null, scope: null }, pegawaiId: "p1", unitKerjaId: "u1" } as never;

describe("PanelData", () => {
  beforeEach(() => mocks.baca.mockReset());

  it("kosong: pesan kosong dan waktu sinkron", async () => {
    mocks.baca.mockResolvedValue({ ok: true, value: { baris: [], sinkronTerakhir: null } });
    const html = await renderPage(PanelData, props);
    expect(html).toContain("Belum ada riwayat tim");
    expect(mocks.baca).toHaveBeenCalledWith(props);
  });

  it("ditolak use case atau query gagal: tampilan galat tanpa pesan teknis", async () => {
    mocks.baca.mockResolvedValue({ ok: false, error: new Error("tolak") });
    expect(await renderPage(PanelData, props)).toContain("tidak dapat dimuat");
    mocks.baca.mockRejectedValue(new Error("rahasia SQL"));
    const html = await renderPage(PanelData, props);
    expect(html).toContain("tidak dapat dimuat");
    expect(html).not.toContain("rahasia SQL");
  });
});
