"use client";

import * as React from "react";
import { Button, cn } from "@bpsprovkaltara/design-system";

/**
 * FilterToolbar — card tipis pembungkus area filter.
 * Berisi header "Filter" + tombol Reset (hanya muncul saat hasFilter=true).
 */
export function FilterToolbar({
  hasFilter,
  onReset,
  actions,
  className,
  children,
}: {
  hasFilter: boolean;
  onReset: () => void;
  actions?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "mb-6 rounded-xl border border-border bg-card px-4 py-3 shadow-sm",
        className,
      )}
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-content-tertiary">
          Filter
        </span>
        {hasFilter && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onReset}
            className="h-7 px-2 text-xs"
          >
            Reset
          </Button>
        )}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        {children}
        {actions ? (
          <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>
        ) : null}
      </div>
    </div>
  );
}

/**
 * FilterToolbar.Field — label + kontrol dalam grid responsif.
 */
FilterToolbar.Field = function FilterField({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <span className="text-xs text-content-tertiary">{label}</span>
      {children}
    </div>
  );
};
