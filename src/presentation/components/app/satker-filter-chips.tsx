"use client";

import { Fragment } from "react";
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
  /** Garis pemisah sesudah item ini (varian `segmen`), mis. setelah Provinsi. */
  pemisah?: boolean;
}

/**
 * Deret chip filter Satuan Kerja yang dipakai bersama lintas halaman.
 *
 * Hanya ada 7 opsi (Seluruh Kaltara + 6 satker), jadi deret tombol lebih
 * cepat dibaca daripada dropdown.
 *
 * Dua varian visual:
 * - `segmen` — kontrol segmen terang di kepala dashboard; menggulir mendatar
 *   di layar sempit.
 * - `page` — dipakai di halaman list: Button DS `size="sm"` (h-8) dengan
 *   `variant default/outline`, bahasa visual yang sama dengan `FilterChips`.
 *
 * Komponen ini murni presentasi: state/navigasi diserahkan ke pemanggil lewat
 * `onSelect`. Dashboard memakai `useState` lokal; halaman list memakai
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
  variant?: "segmen" | "page";
  label?: string;
  className?: string;
  /** Satu baris tanpa wrap — induk yang menyediakan scroll horizontal. */
  nowrap?: boolean;
}) {
  if (variant === "segmen") {
    return (
      <div
        className={cn(
          "flex min-w-0 overflow-x-auto rounded-xl bg-surface-sunken p-1 [scrollbar-width:none]",
          className,
        )}
      >
        {items.map((item) => {
          const selected = item.id === selectedId;
          return (
            <Fragment key={item.id ?? "semua"}>
              <Button
                type="button"
                variant="ghost"
                onClick={() => onSelect(item.id)}
                aria-pressed={selected}
                // Nama lengkap hanya bila memuat label yang terlihat (WCAG 2.5.3); "Seluruh Kaltara" tidak.
                aria-label={item.id === null ? undefined : item.nama}
                className={cn(
                  "h-10 shrink-0 rounded-lg px-3 text-[13px] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-offset-0",
                  selected
                    ? "bg-card font-semibold text-content-primary shadow-sm hover:bg-card"
                    : "font-medium text-content-secondary hover:text-content-primary",
                )}
              >
                {item.label ?? labelSingkatSatker(item.nama)}
              </Button>
              {item.pemisah && (
                <span aria-hidden className="mx-1 my-2 w-px shrink-0 bg-border-strong" />
              )}
            </Fragment>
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
