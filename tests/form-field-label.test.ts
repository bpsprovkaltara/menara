import assert from "node:assert/strict";
import { createElement, type ComponentProps, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it } from "bun:test";
import { FormField } from "@/presentation/components/forms/FormField";
import {
  NumberInput,
  SelectInput,
  Textarea,
  TextInput,
} from "@/presentation/components/forms/inputs";

function render(
  child: ReactElement,
  field: { error?: string; hint?: string; required?: boolean } = {}
) {
  return renderToStaticMarkup(
    createElement(
      FormField,
      // children dikirim sebagai argumen ketiga (react/no-children-prop).
      { label: "Nama", ...field } as ComponentProps<typeof FormField>,
      child
    )
  );
}

function labelFor(html: string) {
  const id = html.match(/<label[^>]*\sfor="([^"]+)"/)?.[1];
  assert.ok(id, "label tanpa atribut for");
  return id;
}

describe("FormField menghubungkan label ke kontrol (menara#43)", () => {
  it.each([
    ["TextInput", createElement(TextInput), "input"],
    ["NumberInput", createElement(NumberInput), "input"],
    ["Textarea", createElement(Textarea), "textarea"],
  ])("%s: label for = id kontrol", (_, child, tag) => {
    const html = render(child);
    const id = labelFor(html);
    assert.match(html, new RegExp(`<${tag}[^>]*\\sid="${id}"`));
  });

  it("SelectInput: id jatuh ke trigger yang terlihat, bukan <select> tersembunyi", () => {
    const html = render(
      createElement(SelectInput, null, createElement("option", { value: "a" }, "A"))
    );
    const id = labelFor(html);
    assert.match(html, new RegExp(`<button[^>]*\\sid="${id}"`));
    assert.doesNotMatch(html, new RegExp(`<select[^>]*\\sid="${id}"`));
  });

  it("hint dirujuk lewat aria-describedby", () => {
    const html = render(createElement(TextInput), { hint: "huruf kecil" });
    const ref = html.match(/<input[^>]*aria-describedby="([^"]+)"/)?.[1];
    assert.ok(ref);
    assert.match(html, new RegExp(`<p[^>]*id="${ref}"[^>]*>huruf kecil</p>`));
    assert.doesNotMatch(html, /\saria-invalid=/);
  });

  it("error menggantikan hint dan menandai aria-invalid", () => {
    const html = render(createElement(TextInput), {
      hint: "huruf kecil",
      error: "Wajib diisi",
    });
    const ref = html.match(/<input[^>]*aria-describedby="([^"]+)"/)?.[1];
    assert.match(html, new RegExp(`<p[^>]*id="${ref}"[^>]*>Wajib diisi</p>`));
    assert.match(html, /<input[^>]*aria-invalid="true"/);
    assert.doesNotMatch(html, /huruf kecil/);
  });

  it("tanda wajib tidak masuk nama aksesibel", () => {
    const html = render(createElement(TextInput), { required: true });
    assert.match(html, /<span aria-hidden="true"[^>]*>\*<\/span>/);
  });

  it("id eksplisit dari pemanggil tetap menang", () => {
    const html = render(createElement(TextInput, { id: "custom" }));
    assert.match(html, /<input[^>]*\sid="custom"/);
  });

  it("tanpa FormField, input tidak mendapat id/aria tambahan", () => {
    const html = renderToStaticMarkup(createElement(TextInput));
    assert.doesNotMatch(html, /\s(id|aria-describedby|aria-invalid)=/);
  });
});
