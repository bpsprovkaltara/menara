import Link from "next/link";
import { cn } from "@bpsprovkaltara/design-system";

export type Modul = "mutasi" | "tugas-belajar";

const MODUL_OPTIONS: { value: Modul; label: string }[] = [
  { value: "mutasi", label: "Mutasi" },
  { value: "tugas-belajar", label: "Tugas Belajar" },
];

/**
 * Segmented control link-based untuk memilih modul aktif (Mutasi / Tugas
 * Belajar). Link-based (bukan Radix Tabs) karena pagination di bawahnya
 * memakai <Link> — Tabs client-side akan mereset state saat navigasi.
 */
export function ModulTabs({
  periode,
  modulAktif,
}: {
  periode: string;
  modulAktif: Modul;
}) {
  return (
    <div className="inline-flex gap-1 rounded-full border border-border-subtle bg-card p-1 shadow-elevation-1">
      {MODUL_OPTIONS.map((opt) => {
        const aktif = opt.value === modulAktif;
        return (
          <Link
            key={opt.value}
            href={`/mutasi?periode=${encodeURIComponent(periode)}&modul=${opt.value}`}
            aria-current={aktif ? "page" : undefined}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
              aktif
                ? "bg-brand-primary text-primary-foreground shadow-sm"
                : "text-content-tertiary hover:bg-surface-sunken hover:text-foreground",
            )}
          >
            {opt.label}
          </Link>
        );
      })}
    </div>
  );
}
