import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  urutanPeriode,
  labelPeriodeTab,
  urutkanPeriodeTabs,
  type PeriodeTabItem,
} from "../src/shared/utils/periode";

function periode(id: string, tahun: number, semester: number, final = false): PeriodeTabItem {
  return { id, tahun, semester, finalisasiPada: final ? new Date("2025-12-31") : null };
}

describe("urutanPeriode", () => {
  it("monoton: S1 < S2 tahun sama, tahun berikutnya menang", () => {
    assert.equal(urutanPeriode(2025, 1), 4050);
    assert.equal(urutanPeriode(2025, 2), 4051);
    assert.equal(urutanPeriode(2026, 1), 4052);
    assert.ok(urutanPeriode(2026, 1) > urutanPeriode(2025, 2));
  });
});

describe("labelPeriodeTab", () => {
  it("format tahun · S<semester>", () => {
    assert.equal(labelPeriodeTab(2026, 1), "2026 · S1");
    assert.equal(labelPeriodeTab(2026, 2), "2026 · S2");
  });
});

describe("urutkanPeriodeTabs", () => {
  it("aktif selalu memimpin, sisanya termuda dulu", () => {
    const items = [
      periode("p-2024-2", 2024, 2, true),
      periode("p-2026-1", 2026, 1), // aktif
      periode("p-2025-2", 2025, 2, true),
      periode("p-2026-2", 2026, 2), // berikutnya
    ];
    const sorted = urutkanPeriodeTabs(items, "p-2026-1").map((p) => p.id);
    assert.deepEqual(sorted, ["p-2026-1", "p-2026-2", "p-2025-2", "p-2024-2"]);
  });

  it("memiliki periode aktif yang final pun tetap memimpin", () => {
    // Konteks: admin membuka detail periode final lama — tab aktif = itu,
    // tetap harus memimpin agar urutan stabil.
    const items = [
      periode("p-2026-1", 2026, 1),
      periode("p-2025-2", 2025, 2, true), // yang sedang dilihat (final)
      periode("p-2026-2", 2026, 2),
    ];
    const sorted = urutkanPeriodeTabs(items, "p-2025-2").map((p) => p.id);
    assert.deepEqual(sorted, ["p-2025-2", "p-2026-2", "p-2026-1"]);
  });

  it("tidak memutasi array input", () => {
    const items = [periode("b", 2025, 2, true), periode("a", 2026, 1)];
    const snapshot = items.map((p) => p.id);
    urutkanPeriodeTabs(items, "a");
    assert.deepEqual(items.map((p) => p.id), snapshot);
  });
});
