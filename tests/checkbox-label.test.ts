import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it } from "bun:test";
import { Checkbox } from "@/presentation/components/forms/inputs";

describe("Checkbox berlabel", () => {
  const html = renderToStaticMarkup(createElement(Checkbox, { label: "Kirim ke provinsi" }));

  it("hanya satu kontrol fokus: label bukan tombol kedua", () => {
    assert.equal((html.match(/<button/g) ?? []).length, 1);
    assert.match(html, /<button[^>]*role="checkbox"/);
  });

  it("label menunjuk ke checkbox lewat for/id (klik label tetap mencentang)", () => {
    const id = html.match(/<button[^>]*\sid="([^"]+)"/)?.[1];
    assert.ok(id);
    assert.match(html, new RegExp(`<label[^>]*for="${id}"[^>]*>Kirim ke provinsi</label>`));
  });
});
