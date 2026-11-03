/**
 * Smoke aksesibilitas (TESTING.md §5): axe dengan tag WCAG 2.0/2.1/2.2 A dan
 * AA; pelanggaran berdampak serious atau critical menggagalkan test. Aturan
 * yang dikenal gagal hanya boleh dimatikan per aturan, dengan tautan issue.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

const TAG_WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"];

// Pelanggaran dari @bpsprovkaltara/design-system; hapus entri saat issue-nya selesai.
const ATURAN_DIMATIKAN = [
  "color-contrast", // https://github.com/bpsprovkaltara/design-system/issues/28
  "aria-valid-attr-value", // https://github.com/bpsprovkaltara/design-system/issues/29
  "aria-prohibited-attr", // https://github.com/bpsprovkaltara/design-system/issues/30
];

export async function periksaAksesibilitas(page: Page): Promise<void> {
  const hasil = await new AxeBuilder({ page })
    .withTags(TAG_WCAG)
    .disableRules(ATURAN_DIMATIKAN)
    .analyze();
  const berat = hasil.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
  expect(berat, `pelanggaran axe di ${page.url()}`).toEqual([]);
}
