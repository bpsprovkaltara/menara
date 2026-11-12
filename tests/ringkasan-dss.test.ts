import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { klasifikasiAkState } from "../src/shared/utils/pak";

describe("klasifikasiAkState (F5 DSS bucket)", () => {
  it("currentAk >= batasAtas → MEMENUHI", () => {
    assert.equal(
      klasifikasiAkState({ currentAk: 150, batasAtas: 150, avgAkPerBulan: 1 }),
      "MEMENUHI"
    );
    assert.equal(
      klasifikasiAkState({ currentAk: 160, batasAtas: 150, avgAkPerBulan: 1 }),
      "MEMENUHI"
    );
  });

  it("sisa AK ≤ 3× rata-rata → LAYAK_3", () => {
    // sisa = 3, avg = 1 → monthsNeeded = 3 → LAYAK_3
    assert.equal(
      klasifikasiAkState({ currentAk: 147, batasAtas: 150, avgAkPerBulan: 1 }),
      "LAYAK_3"
    );
    // sisa = 6, avg = 2 → monthsNeeded = 3 → LAYAK_3
    assert.equal(
      klasifikasiAkState({ currentAk: 144, batasAtas: 150, avgAkPerBulan: 2 }),
      "LAYAK_3"
    );
  });

  it("sisa AK = 4–6× rata-rata → LAYAK_6", () => {
    // sisa = 4, avg = 1 → monthsNeeded = 4 → LAYAK_6
    assert.equal(
      klasifikasiAkState({ currentAk: 146, batasAtas: 150, avgAkPerBulan: 1 }),
      "LAYAK_6"
    );
    // sisa = 6, avg = 1 → monthsNeeded = 6 → LAYAK_6
    assert.equal(
      klasifikasiAkState({ currentAk: 144, batasAtas: 150, avgAkPerBulan: 1 }),
      "LAYAK_6"
    );
  });

  it("sisa AK > 6× rata-rata → BELUM", () => {
    assert.equal(
      klasifikasiAkState({ currentAk: 100, batasAtas: 150, avgAkPerBulan: 1 }),
      "BELUM"
    );
  });

  it("avgAkPerBulan = 0 → BELUM (tidak bagi 0)", () => {
    assert.equal(
      klasifikasiAkState({ currentAk: 100, batasAtas: 150, avgAkPerBulan: 0 }),
      "BELUM"
    );
  });

  it("batas pecahan: sisa 3.1 / avg 1 → ceil → 4 → LAYAK_6", () => {
    assert.equal(
      klasifikasiAkState({ currentAk: 146.9, batasAtas: 150, avgAkPerBulan: 1 }),
      "LAYAK_6"
    );
  });
});
