/** Skeleton `loading.tsx` tiap area dashboard merender markup tanpa data (smoke). */
import { describe, expect, it } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Glob } from "bun";

const berkas = [...new Glob("src/app/(dashboard)/**/loading.tsx").scanSync(".")];

describe("loading.tsx dashboard", () => {
  it("ada skeleton per area", () => expect(berkas.length).toBeGreaterThanOrEqual(5));

  it.each(berkas)("%s merender skeleton", async (f) => {
    const { default: Loading } = (await import(`../${f}`)) as { default: () => ReturnType<typeof createElement> };
    expect(renderToStaticMarkup(createElement(Loading)).length).toBeGreaterThan(0);
  });
});
