import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { buildPayload, EMPTY } from "../src/app/(dashboard)/(kepegawaian)/tim-kerja/tim-form-shared";

describe("tim-form-shared buildPayload", () => {
  it("create — payload lengkap bila semua diisi", () => {
    const p = buildPayload({ unitKerjaId: "u1", fungsiTimId: "f1", nama: "Tim A", deskripsi: "Desc" }, false);
    assert.deepEqual(p, { unitKerjaId: "u1", fungsiTimId: "f1", nama: "Tim A", deskripsi: "Desc" });
  });

  it("create — nama kosong di-drop (akan diturunkan use case)", () => {
    const p = buildPayload({ unitKerjaId: "u1", fungsiTimId: "f1", nama: "  ", deskripsi: "" }, false) as Record<string, unknown>;
    assert.equal(p.unitKerjaId, "u1");
    assert.equal(p.fungsiTimId, "f1");
    assert.ok(!("nama" in p));
    assert.ok(!("deskripsi" in p));
  });

  it("edit — hanya nama/deskripsi, unit/fungsi tidak ikut", () => {
    const p = buildPayload({ unitKerjaId: "u1", fungsiTimId: "f1", nama: "Tim B", deskripsi: "" }, true);
    assert.deepEqual(p, { nama: "Tim B" });
    assert.ok(!("unitKerjaId" in p));
    assert.ok(!("fungsiTimId" in p));
  });

  it("edit — semua kosong → payload kosong (no-op)", () => {
    const p = buildPayload(EMPTY, true);
    assert.deepEqual(p, {});
  });

  it("create — trim whitespace", () => {
    const p = buildPayload({ unitKerjaId: "u1", fungsiTimId: "f1", nama: "  Tim A  ", deskripsi: "  d  " }, false);
    assert.equal((p as { nama: string }).nama, "Tim A");
    assert.equal((p as { deskripsi: string }).deskripsi, "d");
  });
});
