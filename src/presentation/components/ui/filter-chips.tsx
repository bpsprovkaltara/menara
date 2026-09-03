import { LinkButton } from "@bpsprovkaltara/design-system";

/**
 * Deret chip filter berbasis link (navigasi route sungguhan, bukan state
 * lokal) — dipakai untuk filter bar sederhana seperti status/kategori.
 *
 * `showLabel` menampilkan `label` sebagai teks kasat mata di sebelah deret
 * chip (dipakai saat label penting dibaca langsung, mis. deret angka tahun
 * tanpa konteks lain). Saat aktif, `<nav>` terhubung ke teks itu lewat
 * `aria-labelledby` alih-alih `aria-label` ganda.
 */
export function FilterChips({
  label,
  items,
  showLabel = false,
  className,
}: {
  label: string;
  items: { href: string; label: string; active: boolean }[];
  showLabel?: boolean;
  className?: string;
}) {
  const labelId = showLabel
    ? `filter-chips-label-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
    : undefined;

  return (
    <nav
      aria-label={showLabel ? undefined : label}
      aria-labelledby={labelId}
      className={className}
    >
      <div className={showLabel ? "flex flex-wrap items-center gap-2" : "flex flex-wrap gap-2"}>
        {showLabel && (
          <span id={labelId} className="text-sm font-medium text-content-tertiary">
            {label}
          </span>
        )}
        {items.map((item) => (
          <LinkButton
            key={item.href}
            href={item.href}
            // size="sm" WAJIB, bukan "xs": xs = h-6 px-2 text-[11px] — tap
            // target 24px dan teks 11px, di bawah floor aksesibilitas.
            // sm = h-8 text-body-sm, sejajar kontrol lain.
            size="sm"
            variant={item.active ? "default" : "outline"}
            aria-current={item.active ? "true" : undefined}
          >
            {item.label}
          </LinkButton>
        ))}
      </div>
    </nav>
  );
}
