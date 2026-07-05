import Link from "next/link";
import { cn } from "@bpsprovkaltara/design-system";

const STATUS_FILTER_OPTIONS = [
  { value: "", label: "Semua Status" },
  { value: "DRAFT", label: "Draft" },
  { value: "SIAP_VERIFIKASI", label: "Siap Verifikasi" },
  { value: "SIAP_USUL", label: "Siap Usul" },
  { value: "DIUSULKAN", label: "Diusulkan" },
  { value: "DITOLAK", label: "Ditolak" },
];

/**
 * Chip filter status untuk halaman Daftar Usulan Kenaikan Pangkat.
 * Bahasa visual pill mengikuti chips dashboard hero; dibungkus card
 * agar sejajar dengan FilterToolbar di halaman list lain.
 */
export function StatusChips({
  statusAktif,
  counts,
}: {
  statusAktif: string | undefined;
  counts?: { statusUsulan: string; _count: number }[];
}) {
  const countFor = (value: string) =>
    counts?.find((c) => c.statusUsulan === value)?._count;
  const totalCount = counts?.reduce((sum, c) => sum + c._count, 0);

  return (
    <div className="mb-4 rounded-2xl border border-border-subtle bg-card px-4 py-3.5 shadow-elevation-1">
      <span className="mb-2.5 block text-xs font-semibold uppercase tracking-wide text-content-tertiary">
        Filter Status
      </span>
      <div className="flex flex-wrap gap-2">
        {STATUS_FILTER_OPTIONS.map((opt) => {
          const aktif = statusAktif === (opt.value || undefined);
          const n = opt.value ? countFor(opt.value) : totalCount;
          return (
            <Link
              key={opt.value}
              href={
                opt.value
                  ? `/kenaikan-pangkat/usulan?status=${opt.value}`
                  : "/kenaikan-pangkat/usulan"
              }
              aria-current={aktif ? "page" : undefined}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
                aktif
                  ? "bg-accent text-accent-foreground shadow-sm"
                  : "bg-surface-sunken text-content-tertiary hover:bg-surface-sunken/70 hover:text-foreground",
              )}
            >
              {opt.label}
              {n != null && ` (${n})`}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
