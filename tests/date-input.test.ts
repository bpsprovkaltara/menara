import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it } from "bun:test";
import { DateInput } from "@/presentation/components/forms/inputs";

describe("DateInput backing input", () => {
  const html = renderToStaticMarkup(
    createElement(DateInput, { name: "tanggalEfektif", defaultValue: "2026-10-22" }),
  );
  const backing = html.match(/<input[^>]*name="tanggalEfektif"[^>]*>/)?.[0] ?? "";

  // For type="hidden", defaultValue IS the value, so every re-render reset the
  // picked date to "" and react-hook-form's `required` check failed.
  it("is not type=hidden, so a re-render cannot reset the picked date", () => {
    assert.ok(backing, "backing input with the field name is rendered");
    assert.doesNotMatch(backing, /type="hidden"/);
  });

  it("stays invisible and out of the tab order", () => {
    assert.match(backing, /\shidden=""/);
    assert.match(backing, /tabindex="-1"/);
    assert.match(backing, /aria-hidden="true"/);
  });

  it("still carries the yyyy-MM-dd value for form posts", () => {
    assert.match(backing, /value="2026-10-22"/);
  });
});
