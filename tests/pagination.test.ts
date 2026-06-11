import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildPageHref,
  getPageSlice,
  getTotalPages,
  parsePageParam,
} from "../src/shared/utils/pagination";

describe("pagination utilities", () => {
  it("normalizes invalid page values to the first page", () => {
    assert.equal(parsePageParam(undefined), 1);
    assert.equal(parsePageParam(""), 1);
    assert.equal(parsePageParam("abc"), 1);
    assert.equal(parsePageParam("0"), 1);
    assert.equal(parsePageParam("-3"), 1);
    assert.equal(parsePageParam(["4", "5"]), 4);
  });

  it("calculates total pages with a minimum of one page", () => {
    assert.equal(getTotalPages(0, 20), 1);
    assert.equal(getTotalPages(1, 20), 1);
    assert.equal(getTotalPages(40, 20), 2);
    assert.equal(getTotalPages(41, 20), 3);
  });

  it("slices in-memory result sets using one-based pages", () => {
    const rows = [1, 2, 3, 4, 5];

    assert.deepEqual(getPageSlice(rows, 1, 2), [1, 2]);
    assert.deepEqual(getPageSlice(rows, 2, 2), [3, 4]);
    assert.deepEqual(getPageSlice(rows, 3, 2), [5]);
  });

  it("builds page links while preserving existing filters", () => {
    const href = buildPageHref("/pegawai", {
      page: "1",
      search: "rahman",
      unitKerjaId: "satker-1",
      empty: undefined,
    }, "page", 2);

    assert.equal(href, "/pegawai?search=rahman&unitKerjaId=satker-1&page=2");
  });
});
