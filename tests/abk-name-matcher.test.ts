import { readFileSync } from "node:fs";
import { describe, expect, it } from "bun:test";
import { parseAbkWorkbookBuffer } from "@/infrastructure/abk/parse-abk-workbook";
import { matchAbkEmployees, type AbkEmployeeRosterRow } from "@/core/use-cases/abk/import-match-employees";

const parsed = parseAbkWorkbookBuffer(readFileSync(new URL("./fixtures/abk-pemetaan.xlsx", import.meta.url)), "abk-pemetaan.xlsx");
const roster: AbkEmployeeRosterRow[] = [{ nip: "209901012099011061", nama: "Uji Pemetaan", wilayah: "Prov. Kalimantan Utara" }];
const mapping = { kodeBps: "6500" as const, namaSumber: "Uji Pemetaan Ejaan SE", nip: roster[0].nip, alasan: "Koreksi sintetis" };
describe("pemetaan nama workbook sintetis", () => {
  it("uses normalized source within the satker without guessing", () => {
    expect(matchAbkEmployees(parsed, roster, []).stats.unmatched).toBe(1);
    expect(matchAbkEmployees(parsed, roster, [{ ...mapping, namaSumber: " DR. UJI PEMETAAN EJAAN SE, S.Stat. " }]).stats.override).toBe(1);
  });
  it("ignores unrelated mappings including invalid targets outside this workbook", () => {
    expect(matchAbkEmployees(parsed, roster, [mapping, { ...mapping, namaSumber: "Tidak Ada", nip: "missing" }, { ...mapping, kodeBps: "6501", nip: "missing" }]).stats.override).toBe(1);
  });
  it("rejects relevant duplicate normalized mappings and wrong satker targets", () => {
    expect(() => matchAbkEmployees(parsed, roster, [mapping, { ...mapping, namaSumber: "UJI PEMETAAN EJAAN SE, S.Stat." }])).toThrow(/ambigu/);
    expect(() => matchAbkEmployees(parsed, [{ ...roster[0], wilayah: "Kab. Nunukan" }], [mapping])).toThrow(/satker yang sama/);
    expect(() => matchAbkEmployees(parsed, roster, [{ ...mapping, nip: "missing" }])).toThrow(/tidak ada/);
  });
  it("does not choose between identical same-satker employee names", () => {
    const exact = [{ ...roster[0], nama: mapping.namaSumber }, { ...roster[0], nama: mapping.namaSumber, nip: "209901012099011062" }];
    expect(matchAbkEmployees(parsed, exact, []).stats.unmatched).toBe(1);
    expect(matchAbkEmployees(parsed, exact, [mapping]).stats.override).toBe(1);
  });
});
