"use client";

import * as React from "react";
import { Button, Input, cn } from "@bpsprovkaltara/design-system";
import { Search, X } from "lucide-react";
import { EventReveal } from "@/components/ui/event-reveal";
import { tapScale } from "@/shared/lib/motion";
import { motion } from "motion/react";

/**
 * FilterToolbar — card tipis pembungkus area filter.
 * Berisi header "Filter" + tombol Reset (hanya muncul saat hasFilter=true).
 * Visual disamakan dengan card tabel: rounded-2xl + border-subtle + elevation-1.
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
        "mb-4 rounded-2xl border border-border-subtle bg-card px-4 py-3.5 shadow-elevation-1",
        className,
      )}
    >
      <div className="mb-2.5 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-content-tertiary">
          Filter
        </span>
        <EventReveal show={hasFilter} id="filter-reset">
          <motion.div whileTap={tapScale}>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onReset}
              className="h-7 gap-1 px-2 text-xs"
            >
              <X className="size-3.5" aria-hidden />
              Reset
            </Button>
          </motion.div>
        </EventReveal>
      </div>
      <div className="flex flex-wrap items-end gap-3">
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

/**
 * FilterToolbar.Search — field pencarian dengan icon + form submit,
 * gaya sama dengan search di topbar. Dedupe markup yang dulu di-copy
 * di tiap filter-bar halaman.
 */
FilterToolbar.Search = function FilterSearch({
  label = "Cari",
  value,
  onChange,
  onSubmit,
  placeholder = "Cari…",
  className,
}: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <FilterToolbar.Field label={label}>
      <form
        className="relative"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-content-tertiary"
          aria-hidden
        />
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={cn(
            "w-64 border-none bg-surface-sunken pl-9 focus-visible:ring-brand-primary",
            className,
          )}
        />
      </form>
    </FilterToolbar.Field>
  );
};
