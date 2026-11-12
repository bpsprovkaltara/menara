import { describe, expect, it } from "bun:test";
import { gabung, jumlahArea, parseLcov, type Total } from "../scripts/coverage-gate";

const lcov = (sf: string, da: Array<[number, number]>, fnf: number, fnh: number) =>
  [`SF:${sf}`, `FNF:${fnf}`, `FNH:${fnh}`, ...da.map(([n, h]) => `DA:${n},${h}`), "end_of_record"].join("\n");

describe("scripts/coverage-gate", () => {
  it("jumlahArea menjumlah hanya berkas berawalan prefix", () => {
    const total = new Map<string, Total>([
      ["src/core/a.ts", { lines: [8, 10], functions: [1, 2] }],
      ["src/core/b.ts", { lines: [2, 10], functions: [0, 2] }],
      ["src/app/c.ts", { lines: [10, 10], functions: [2, 2] }],
    ]);
    expect(jumlahArea(total, "src/core/")).toEqual({ lines: [10, 20], functions: [1, 4] });
    expect(jumlahArea(total, "src/tidak-ada/")).toBeNull();
  });

  it("gabung menjumlah hit lines antar lane dan memakai penyebut berkas dasar", () => {
    const dasar = parseLcov(lcov("src/x.ts", [[1, 0], [2, 0], [3, 0]], 2, 0));
    const unit = parseLcov(lcov("src/x.ts", [[1, 1], [2, 0], [3, 0]], 2, 1));
    const integrasi = parseLcov(lcov("src/x.ts", [[1, 0], [2, 5], [3, 0]], 2, 2));
    const hasil = gabung(dasar, [unit, integrasi]).get("src/x.ts")!;
    expect(hasil.lines).toEqual([2, 3]);
    expect(hasil.functions).toEqual([2, 2]);
  });

  it("gabung menghitung berkas yang tak muncul di lane sebagai 0% dan mengabaikan di luar cakupan", () => {
    const dasar = parseLcov(
      [lcov("src/hilang.ts", [[1, 0], [2, 0]], 1, 0), lcov("src/generated/g.ts", [[1, 0]], 1, 0)].join("\n"),
    );
    const hasil = gabung(dasar, [new Map()]);
    expect(hasil.get("src/hilang.ts")!.lines).toEqual([0, 2]);
    expect(hasil.has("src/generated/g.ts")).toBe(false);
  });
});
