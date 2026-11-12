import assert from "node:assert/strict";
import { describe, it } from "bun:test";

import { projectPakAnchor } from "../src/core/use-cases/pak-import/project-pak-anchor";

function closeTo(actual: number, expected: number, tolerance = 0.0001): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `expected ${actual} to be within ${tolerance} of ${expected}`
  );
}

describe("projectPakAnchor", () => {
  it("reproduces Basran's 2026 projection using nilaiBatasBaru", () => {
    const result = projectPakAnchor({
      nilaiPakAwal: 264.213,
      koefisienTahunan: 37.5,
      pengaliBaik: 1,
      nilaiBatasBaru: 300,
      actualAkByMonth: new Map(),
    });

    assert.equal(result.eligibleAtStart, false);
    assert.equal(result.bulanKenaikanPangkat, 12);
    assert.equal(result.proyeksi.length, 12);
    closeTo(result.proyeksi[0].ak, 3.125);
    closeTo(result.proyeksi[0].nilaiPak, 267.338);
    closeTo(result.proyeksi[11].nilaiPak, 301.713);
    assert.ok(result.proyeksi.every((row) => row.sumber === "PROYEKSI_BAIK"));
  });

  it("reproduces Wenny's April eligibility with four-decimal tolerance", () => {
    const result = projectPakAnchor({
      nilaiPakAwal: 96.5,
      koefisienTahunan: 12.5,
      pengaliBaik: 1,
      nilaiBatasBaru: 100,
      actualAkByMonth: new Map(),
    });

    assert.equal(result.eligibleAtStart, false);
    assert.equal(result.bulanKenaikanPangkat, 4);
    closeTo(result.proyeksi[0].nilaiPak, 97.5417);
    closeTo(result.proyeksi[3].nilaiPak, 100.6668);
  });

  it("uses actual AK for recorded months and Baik forecast for missing months", () => {
    const result = projectPakAnchor({
      nilaiPakAwal: 100,
      koefisienTahunan: 12,
      pengaliBaik: 1,
      nilaiBatasBaru: 150,
      actualAkByMonth: new Map([[1, 3]]),
    });

    assert.deepEqual(result.proyeksi.slice(0, 2), [
      { bulan: 1, ak: 3, nilaiPak: 103, sumber: "AKTUAL" },
      { bulan: 2, ak: 1, nilaiPak: 104, sumber: "PROYEKSI_BAIK" },
    ]);
  });

  it("marks an anchor already over the target without inventing an achievement month", () => {
    const result = projectPakAnchor({
      nilaiPakAwal: 120.46,
      koefisienTahunan: 12.5,
      pengaliBaik: 1,
      nilaiBatasBaru: 100,
      actualAkByMonth: new Map(),
    });

    assert.equal(result.eligibleAtStart, true);
    assert.equal(result.bulanKenaikanPangkat, null);
    assert.equal(result.proyeksi.length, 12);
  });
});
