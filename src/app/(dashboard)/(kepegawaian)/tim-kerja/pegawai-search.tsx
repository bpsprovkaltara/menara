"use client";

import { useMemo, useState } from "react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@bpsprovkaltara/design-system";

export type PegawaiSearchOption = { value: string; label: string };

/**
 * Pencarian pegawai inline (bukan Combobox popover). Combobox DS memaksa
 * CommandInput h-11 di wrapper h-9 plus underline fokus inset 2px navy —
 * itu yang terlihat sebagai garis hitam. Pola ini mengikuti global-search.
 */
export function PegawaiSearch({
  options,
  excludeIds = [],
  onSelect,
  placeholder = "Cari nama…",
}: {
  options: PegawaiSearchOption[];
  excludeIds?: string[];
  onSelect: (id: string) => void;
  placeholder?: string;
}) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return options.filter((o) => {
      if (excludeIds.includes(o.value)) return false;
      if (!q) return true;
      return o.label.toLowerCase().includes(q);
    });
  }, [options, excludeIds, query]);

  return (
    <Command
      shouldFilter={false}
      label="Cari pegawai"
      className="h-auto overflow-hidden rounded-md border border-border bg-background [&_[data-slot=command-input-wrapper]]:h-9 [&_[data-slot=command-input-wrapper]]:border-b-0"
    >
      <CommandInput
        value={query}
        onValueChange={setQuery}
        placeholder={placeholder}
        className="h-9 py-0 focus-visible:shadow-none"
      />
      <CommandList className="max-h-52">
        <CommandEmpty>Tidak ada pegawai yang cocok.</CommandEmpty>
        <CommandGroup>
          {filtered.map((o) => (
            <CommandItem
              key={o.value}
              value={o.value}
              onSelect={() => {
                onSelect(o.value);
                setQuery("");
              }}
            >
              {o.label}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}
