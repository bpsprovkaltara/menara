import type { ReactNode } from "react";
import { SectionCard } from "./section-card";

/**
 * Bungkus `SectionCard` untuk pola tabel data: ringkasan angka di header,
 * area tabel yang bisa discroll horizontal, dan slot footer (biasanya
 * `TablePagination`) yang sebelumnya disalin verbatim di tiap halaman.
 */
export function DataTableCard({
  title,
  description,
  summary,
  action,
  footer,
  children,
  className,
}: {
  title?: ReactNode;
  description?: ReactNode;
  summary?: { label: string; value: ReactNode }[];
  action?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const summaryItems = summary && summary.length > 0 ? summary : undefined;

  return (
    <SectionCard
      // CardTitle DS merender <div>, bukan <h2> — heading level dibetulkan
      // di sini lewat elemen eksplisit. Preflight Tailwind mereset
      // font-size/font-weight h2 jadi `inherit`, jadi tampilannya tetap
      // mengikuti className CardTitle tanpa perlu class tambahan.
      title={title && <h2>{title}</h2>}
      // description SectionCard di-truncate satu baris (lihat section-card.tsx),
      // jadi kalimat penuh mengalir lewat headerExtra yang tidak truncate.
      headerExtra={
        description || summaryItems ? (
          <div className="space-y-2">
            {description && (
              <p className="text-xs text-content-tertiary">{description}</p>
            )}
            {summaryItems && (
              <dl className="flex flex-wrap gap-x-6 gap-y-1">
                {summaryItems.map((item) => (
                  <div key={item.label}>
                    <dt className="text-xs text-content-tertiary">{item.label}</dt>
                    <dd className="text-sm font-semibold tabular-nums text-content-primary">
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        ) : undefined
      }
      action={action}
      className={className}
      noPadding
    >
      <div className="overflow-x-auto">{children}</div>
      {footer && (
        <div className="flex items-center border-t border-border-subtle px-6 py-4 text-sm">
          <div className="w-full">{footer}</div>
        </div>
      )}
    </SectionCard>
  );
}
