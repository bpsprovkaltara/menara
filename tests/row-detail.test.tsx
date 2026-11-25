import { describe, expect, it, spyOn } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { RowDetail } from "@/presentation/lib/row-detail";

describe("RowDetail", () => {
  it("merender tautan detail tanpa warning key React", () => {
    const err = spyOn(console, "error").mockImplementation(() => {});
    const html = renderToStaticMarkup(<RowDetail href="/tim-kerja/1" label="Lihat detail X" />);
    const pesan = err.mock.calls.map((c) => String(c[0])).join("\n");
    err.mockRestore();
    expect(html).toContain('href="/tim-kerja/1"');
    expect(html).toContain('aria-label="Lihat detail X"');
    expect(pesan).not.toContain("unique \"key\"");
  });
});
