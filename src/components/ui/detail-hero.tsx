import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Card, cn } from "@bpsprovkaltara/design-system";

/**
 * Hero header for detail pages: a back link, an avatar/initial (or icon) chip,
 * a title + subtitle, and a row of status badges. Gives every detail page a
 * consistent, prominent header.
 */
export function DetailHero({
  backHref,
  backLabel,
  title,
  subtitle,
  badges,
  icon,
  actions,
  className,
}: {
  backHref: string;
  backLabel: string;
  title: string;
  subtitle?: ReactNode;
  badges?: ReactNode;
  /** Custom leading visual; defaults to the title's first initial. */
  icon?: ReactNode;
  /** Optional action buttons rendered beside the title. */
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-3", className)}>
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 text-sm text-content-tertiary transition-colors hover:text-content-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        {backLabel}
      </Link>

      <Card className="overflow-hidden rounded-2xl border-border-subtle shadow-elevation-1">
        <div className="relative">
          {/* Brand gradient strip */}
          <div className="h-16 bg-gradient-to-r from-brand-primary to-brand-accent" />
          <div className="flex flex-col gap-3 px-5 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="-mt-8 flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-card text-2xl font-semibold uppercase text-brand-primary shadow-elevation-2 ring-1 ring-border-subtle [&_svg]:h-7 [&_svg]:w-7">
                {icon ?? title.charAt(0)}
              </div>
              <div className="min-w-0 flex-1 pt-1">
                <h1 className="font-display truncate text-2xl font-semibold text-content-primary">
                  {title}
                </h1>
                {subtitle && (
                  <p className="mt-0.5 truncate text-sm text-content-secondary">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
            {actions && <div className="shrink-0">{actions}</div>}
          </div>
          {badges && (
            <div className="flex flex-wrap gap-2 px-5 pb-5">{badges}</div>
          )}
        </div>
      </Card>
    </div>
  );
}
