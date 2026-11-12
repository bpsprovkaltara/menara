import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  buildPayload,
  EMPTY,
  type TimKerjaFormValues,
} from "../src/app/(dashboard)/(kepegawaian)/tim-kerja/tim-form-shared";

const filled: TimKerjaFormValues = {
  nama: "Tim Sosial",
  fungsiTimId: "f1",
  deskripsi: "Desc",
  berlakuPadaJenisSatker: ["PROVINSI", "KABUPATEN"],
  jabatanPenugasanIds: ["j1", "j2"],
  tglMulai: "2026-01-01",
  tglSelesai: "2026-12-31",
};

describe("tim-form-shared buildPayload", () => {
  it("create — nama wajib; cakupan + ids ikut; fungsi terisi", () => {
    const p = buildPayload(filled, false);
    assert.deepEqual(p, {
      nama: "Tim Sosial",
      fungsiTimId: "f1",
      berlakuPadaJenisSatker: ["PROVINSI", "KABUPATEN"],
      jabatanPenugasanIds: ["j1", "j2"],
      deskripsi: "Desc",
      tglMulai: "2026-01-01",
      tglSelesai: "2026-12-31",
    });
  });

  it("create — fungsiTimId kosong di-drop", () => {
    const p = buildPayload({ ...filled, fungsiTimId: "  " }, false) as Record<
      string,
      unknown
    >;
    assert.ok(!("fungsiTimId" in p));
    assert.equal(p.nama, "Tim Sosial");
    assert.deepEqual(p.berlakuPadaJenisSatker, ["PROVINSI", "KABUPATEN"]);
    assert.deepEqual(p.jabatanPenugasanIds, ["j1", "j2"]);
  });

  it("create — deskripsi dan tanggal kosong di-drop", () => {
    const p = buildPayload(
      { ...filled, deskripsi: "  ", tglMulai: "", tglSelesai: "  " },
      false,
    ) as Record<string, unknown>;
    assert.ok(!("deskripsi" in p));
    assert.ok(!("tglMulai" in p));
    assert.ok(!("tglSelesai" in p));
  });

  it("edit — tidak memuat fungsiTimId; cakupan + ids ikut", () => {
    const p = buildPayload(filled, true) as Record<string, unknown>;
    assert.ok(!("fungsiTimId" in p));
    assert.equal(p.nama, "Tim Sosial");
    assert.deepEqual(p.berlakuPadaJenisSatker, ["PROVINSI", "KABUPATEN"]);
    assert.deepEqual(p.jabatanPenugasanIds, ["j1", "j2"]);
    assert.equal(p.deskripsi, "Desc");
    assert.equal(p.tglMulai, "2026-01-01");
    assert.equal(p.tglSelesai, "2026-12-31");
  });

  it("edit — tanggal dan deskripsi dikosongkan jadi null, bukan di-drop", () => {
    const p = buildPayload(
      { ...filled, deskripsi: "  ", tglMulai: "", tglSelesai: "  " },
      true,
    );
    assert.deepEqual(p, {
      nama: "Tim Sosial",
      deskripsi: null,
      berlakuPadaJenisSatker: ["PROVINSI", "KABUPATEN"],
      jabatanPenugasanIds: ["j1", "j2"],
      tglMulai: null,
      tglSelesai: null,
    });
    assert.ok(!("fungsiTimId" in p));
  });

  it("create — trim whitespace", () => {
    const p = buildPayload(
      { ...filled, nama: "  Tim A  ", deskripsi: "  d  ", fungsiTimId: "  f1  " },
      false,
    );
    assert.equal((p as { nama: string }).nama, "Tim A");
    assert.equal((p as { deskripsi: string }).deskripsi, "d");
    assert.equal((p as { fungsiTimId: string }).fungsiTimId, "f1");
  });

  it("EMPTY create — nama string kosong tetap ada; fungsi di-drop", () => {
    const p = buildPayload(EMPTY, false) as Record<string, unknown>;
    assert.equal(p.nama, "");
    assert.ok(!("fungsiTimId" in p));
    assert.deepEqual(p.berlakuPadaJenisSatker, []);
    assert.deepEqual(p.jabatanPenugasanIds, []);
  });
});
