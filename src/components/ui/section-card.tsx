import type { ReactNode } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  cn,
} from "@bpsprovkaltara/design-system";

/**
 * Polished wrapper around the DS Card. Centralizes the app's card look
 * (softer radius, subtle elevation) and offers an optional
 * leading icon chip + header action slot. Open/closed: forwards `className`
 * through `cn` so any instance can still override.
 */
export function SectionCard({
  title,
  description,
  icon,
  action,
  headerExtra,
  children,
  className,
  contentClassName,
  noPadding,
}: {
  title?: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  /** Konten tambahan di bawah judul/deskripsi, tanpa truncate (mis. ringkasan `<dl>`). */
  headerExtra?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  noPadding?: boolean;
}) {
  return (
    <Card
      className={cn(
        "overflow-hidden rounded-2xl border-border-subtle shadow-elevation-1",
        className
      )}
    >
      {/* headerExtra ikut memicu header: DataTableCard memakainya untuk strip
          ringkasan angka pada halaman yang sengaja tanpa judul (judulnya sudah
          di PageHeader), dan tanpa syarat ini strip itu hilang diam-diam. */}
      {(title || action || headerExtra) && (
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
          <div className="flex min-w-0 items-center gap-3">
            {icon && (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-primary/10 text-brand-primary [&_svg]:size-4">
                {icon}
              </span>
            )}
            <div className="min-w-0">
              {title && (
                <CardTitle className="truncate text-sm font-semibold">
                  {title}
                </CardTitle>
              )}
              {description && (
                <p className="mt-0.5 truncate text-xs text-content-tertiary">
                  {description}
                </p>
              )}
              {/* Tidak truncate — beda dari title/description di atas, konten
                  di sini (mis. ringkasan angka) harus wrap alami, bukan terpotong.
                  Tanpa judul di atasnya, margin atas tidak diperlukan. */}
              {headerExtra && (
                <div className={title || description ? "mt-2" : undefined}>
                  {headerExtra}
                </div>
              )}
            </div>
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </CardHeader>
      )}
      {noPadding ? (
        children
      ) : (
        <CardContent className={cn(contentClassName)}>{children}</CardContent>
      )}
    </Card>
  );
}
