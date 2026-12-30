/** Form masuk memanggil validasi ini di peramban, termasuk Safari 17 yang belum mengenal `URL.parse`. */
import { afterEach, expect, it } from "bun:test";
import { sanitizeInternalPath } from "@/shared/validations/internal-path.validation";

const { parse } = URL;
afterEach(() => {
  URL.parse = parse;
});

it("bekerja di peramban tanpa URL.parse", () => {
  Reflect.deleteProperty(URL, "parse");
  expect(sanitizeInternalPath("/saya?tab=1#a")).toBe("/saya?tab=1#a");
  expect(sanitizeInternalPath("//jahat.example")).toBeNull();
  expect(sanitizeInternalPath("//")).toBeNull();
});
