import * as React from "react";
import { cn } from "@bpsprovkaltara/design-system";

interface PageHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string;
  description?: string;
  action?: React.ReactNode;
}

/**
 * Wrapper lokal atas DS PageHeader.
 * Satu perbedaan: <h1> memakai `.font-display` (Fraunces) — judul halaman editorial.
 * API identik dengan DS asli agar migrasi import murni mekanis.
 */
export function PageHeader({
  title,
  description,
  action,
  className,
  ...props
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 border-b pb-4 md:flex-row md:items-end md:justify-between",
        className,
      )}
      {...props}
    >
      <div>
        <h1 className="h2 font-display text-foreground">{title}</h1>
        {description && (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
