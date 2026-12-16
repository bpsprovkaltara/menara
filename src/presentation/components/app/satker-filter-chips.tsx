"use client";

import { Button } from "@/presentation/components/ui/button";
import { cn } from "@/presentation/lib/utils";
import { labelSingkatSatker } from "@/shared/utils/satker";
import { useFilterNavigation } from "@/presentation/hooks/use-filter-navigation";

/**
 * Satu item filter satker. `id: null` = cakupan "seluruh" (tanpa pembatas
 * satker). Label `short` dihasilkan dari `labelSingkatSatker` di sini, tapi
 * boleh di-override lewat `label` saat halaman butuh label lain (mis. menyertakan
 * kode BPS pada halaman kesehatan data).
 */
export interface SatkerChipItem {
  id: string | null;
  nama: string;
  label?: string;
}

/**
 * Deret chip filter Satuan Kerja yang dipakai bersama lintas halaman.
 *
 * Sebelumnya dashboard hero memakai `SatkerChip` lokal (chips besar, gelap) dan
 * halaman list memakai `SelectInput` dropdown di dalam `FilterBar`. Karena
 * hanya ada 7 opsi (Seluruh Kaltara + 6 satker), chips cukup ringkas dan lebih
 * scannable: satu komponen ini menggantikan kedua pola itu.
 *
 * Dua varian visual:
 * - `hero` — dipakai di `DashboardHero`: pill besar (min-h-11), token warm,
 *   ikon centang saat aktif. Sama persis dengan `SatkerChip` lama.
 * - `page` — dipakai di halaman list: Button DS `size="sm"` (h-8) dengan
 *   `variant default/outline`, bahasa visual yang sama dengan `FilterChips`.
 *
 * Komponen ini murni presentasi: state/navigasi diserahkan ke pemanggil lewat
 * `onSelect`. Hero memakai `useState` lokal; halaman list memakai
 * `useFilterNavigation` dan meneruskan `navigate({ satkerId })`.
 */
export function SatkerFilterChips({
  items,
  selectedId,
  onSelect,
  variant = "page",
  label,
  className,
  nowrap = false,
}: {
  items: SatkerChipItem[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  variant?: "hero" | "page";
  label?: string;
  className?: string;
  /** Satu baris tanpa wrap — induk yang menyediakan scroll horizontal. */
  nowrap?: boolean;
}) {
  if (variant === "hero") {
    return (
      <div className={cn("flex min-w-0 flex-wrap gap-2", className)}>
        {items.map((item) => {
          const selected = item.id === selectedId;
          return (
            <Button
              key={item.id ?? "semua"}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-pressed={selected}
              aria-label={item.nama}
              variant={selected ? "default" : "outline"}
              className={cn(
                "min-h-11 shrink-0 rounded-full border px-3 text-xs font-semibold focus-visible:ring-2 focus-visible:ring-[hsl(var(--warm-accent))] focus-visible:ring-offset-2 focus-visible:ring-offset-[hsl(var(--warm-900))] sm:px-4",
                selected
                  ? "border-[hsl(var(--warm-accent))] bg-[hsl(var(--warm-accent))] text-[hsl(var(--warm-950))] hover:bg-[hsl(var(--warm-accent))]/90 active:bg-[hsl(var(--warm-accent))]/80"
                  : "border-[hsl(var(--warm-cream))]/70 bg-transparent text-[hsl(var(--warm-fg))] hover:border-[hsl(var(--warm-cream))] hover:bg-[hsl(var(--warm-cream))]/10 active:bg-[hsl(var(--warm-cream))]/20",
              )}
            >
              {item.label ?? labelSingkatSatker(item.nama)}
            </Button>
          );
        })}
      </div>
    );
  }

  // varian `page` — bahasa visual sama dengan FilterChips (Button size sm,
  // default/outline, aria-pressed). Label `showLabel` opsional di kiri deret.
  const labelId = label
    ? `satker-filter-label-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
    : undefined;

  return (
    <nav
      aria-label={label ? undefined : "Satuan Kerja"}
      aria-labelledby={labelId}
      className={className}
    >
      <div className={cn("flex items-center gap-2", nowrap ? "w-max" : "flex-wrap")}>
        {label && (
          <span id={labelId} className="text-sm font-medium text-content-tertiary">
            {label}
          </span>
        )}
        {items.map((item) => {
          const selected = item.id === selectedId;
          return (
            <Button
              key={item.id ?? "semua"}
              type="button"
              size="sm"
              onClick={() => onSelect(item.id)}
              aria-pressed={selected}
              variant={selected ? "default" : "outline"}
            >
              {item.label ?? labelSingkatSatker(item.nama)}
            </Button>
          );
        })}
      </div>
    </nav>
  );
}

/**
 * Varian URL-driven `SatkerFilterChips` untuk halaman Server Component (mis.
 * peta jabatan, proyeksi) yang membangun konten dari `searchParams` di server.
 *
 * Berbeda dengan filter bar list (yang memakai `onSelect` ke state lokal atau
 * `useFilterNavigation` sendiri), komponen ini membungkus navigasi URL sendiri:
 * `onSelect(id)` → `navigate({ satkerId: id ?? "" })`. `useFilterNavigation`
 * mempertahankan param lain (tahun, search, status, dst.) dan mereset `page`,
 * semantik yang sama dengan link builder rail lama.
 *
 * Semua props serializable — aman dipanggil dari Server Component dengan data
 * hasil use case dari server.
 */
export function SatkerFilterChipsNav({
  basePath,
  items,
  selectedId,
  label,
  className,
  nowrap,
}: {
  basePath: string;
  items: SatkerChipItem[];
  selectedId: string | null;
  label?: string;
  className?: string;
  nowrap?: boolean;
}) {
  const { navigate } = useFilterNavigation(basePath);
  return (
    <SatkerFilterChips
      label={label}
      items={items}
      selectedId={selectedId}
      onSelect={(id) => navigate({ satkerId: id ?? "" })}
      className={className}
      nowrap={nowrap}
    />
  );
}
