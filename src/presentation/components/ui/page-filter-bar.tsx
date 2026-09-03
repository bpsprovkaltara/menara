"use client";

import { FilterBar, cn, type FilterBarProps } from "@bpsprovkaltara/design-system";

/**
 * FilterBar dengan bahasa kartu Menara (rounded-2xl + border-subtle + elevation-1),
 * supaya toolbar filter tidak terlihat berbeda dari kartu tabel di bawahnya.
 *
 * Lebar kolom sengaja diserahkan ke grid FilterBar — jangan memasang `w-auto`
 * atau `min-w-*` pada field di dalamnya, itu yang membuat field jadi tidak rata.
 */
export function PageFilterBar({ className, ...props }: FilterBarProps) {
  return (
    <FilterBar
      className={cn(
        "rounded-2xl border-border-subtle shadow-elevation-1",
        className
      )}
      {...props}
    />
  );
}
