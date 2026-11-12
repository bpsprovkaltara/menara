/**
 * Cakupan berkas untuk gate coverage (ADR 0003). Salinan registry DS dan kode
 * generated dikecualikan; daftar yang sama dulu hidup di `vitest.config.ts` (sebelum ADR 0003).
 */
export const COVERAGE_EXCLUDE = [
  "src/generated/",
  "src/presentation/components/ui/",
  "src/presentation/components/patterns/",
  "src/presentation/hooks/use-toast.ts",
  "src/presentation/hooks/use-persisted-collapsed.ts",
  "src/presentation/lib/utils.ts",
];

export const dalamCakupan = (berkas: string): boolean =>
  (berkas.startsWith("src/") || berkas === "proxy.ts") &&
  /\.(ts|tsx)$/.test(berkas) &&
  !berkas.endsWith(".d.ts") &&
  !COVERAGE_EXCLUDE.some((e) => berkas.startsWith(e));
