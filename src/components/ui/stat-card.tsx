import type { ReactNode } from "react";
import { Card, cn } from "@bpsprovkaltara/design-system";

type Accent = "brand" | "accent" | "success" | "info" | "warning";

const ACCENT_CHIP: Record<Accent, string> = {
  brand: "bg-brand-primary/10 text-brand-primary",
  accent: "bg-brand-accent/15 text-content-accent",
  success: "bg-feedback-success-bg text-feedback-success",
  info: "bg-feedback-info-bg text-feedback-info",
  warning: "bg-feedback-warning-bg text-feedback-warning",
};

const ACCENT_BAR: Record<Accent, string> = {
  brand: "bg-brand-primary",
  accent: "bg-brand-accent",
  success: "bg-feedback-success",
  info: "bg-feedback-info",
  warning: "bg-feedback-warning",
};

/**
 * Enhanced KPI card: a leading icon in a tinted token chip, a large value, an
 * optional helper line, and a colored accent bar along the top. Built on the DS
 * Card + semantic tokens so it tracks the design system palette.
 */
export function StatCard({
  title,
  value,
  helper,
  icon,
  accent = "brand",
  className,
}: {
  title: string;
  value: ReactNode;
  helper?: ReactNode;
  icon?: ReactNode;
  accent?: Accent;
  className?: string;
}) {
  return (
    <Card
      className={cn(
        "relative overflow-hidden rounded-2xl border-border-subtle p-5 shadow-elevation-1 transition-shadow duration-200 hover:shadow-elevation-2",
        className
      )}
    >
      <span
        className={cn("absolute inset-x-0 top-0 h-1", ACCENT_BAR[accent])}
        aria-hidden
      />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-content-tertiary">
            {title}
          </p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-content-primary">
            {value}
          </p>
          {helper && (
            <p className="mt-1 truncate text-xs text-content-tertiary">
              {helper}
            </p>
          )}
        </div>
        {icon && (
          <span
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl [&_svg]:h-5 [&_svg]:w-5",
              ACCENT_CHIP[accent]
            )}
          >
            {icon}
          </span>
        )}
      </div>
    </Card>
  );
}
