/** Komponen klien halaman sinkronisasi tim: render awal (tanpa interaksi). */
import { describe, expect, it, vi } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

import { SinkronkanButton } from "../src/app/(dashboard)/sistem/sinkronisasi-tim/sinkronkan-button";
import Galat from "../src/app/(dashboard)/sistem/sinkronisasi-tim/error";

describe("komponen klien sinkronisasi tim", () => {
  it("tombol mati bila belum dikonfigurasi, aktif bila sudah", () => {
    const mati = renderToStaticMarkup(createElement(SinkronkanButton, { disabled: true }));
    expect(mati).toContain("Sinkronkan sekarang");
    expect(mati).toContain('disabled=""');
    expect(renderToStaticMarkup(createElement(SinkronkanButton, { disabled: false }))).not.toContain('disabled=""');
  });

  it("halaman galat tidak menampilkan pesan teknis", () => {
    const html = renderToStaticMarkup(createElement(Galat, { error: new Error("rahasia SQL"), reset: () => {} }));
    expect(html).toContain("tidak dapat dimuat");
    expect(html).not.toContain("rahasia SQL");
  });
});
