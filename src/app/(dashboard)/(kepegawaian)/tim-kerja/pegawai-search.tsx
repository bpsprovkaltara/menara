"use client";

import { useMemo, useState } from "react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/presentation/components/ui/command";

export type PegawaiSearchOption = { value: string; label: string };

/** Pencarian pegawai inline — `Command variant="inline"`, bukan Combobox popover. */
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
      variant="inline"
      label="Cari pegawai"
      className="overflow-hidden rounded-md border border-border bg-background"
    >
      <CommandInput
        value={query}
        onValueChange={setQuery}
        placeholder={placeholder}
        wrapperClassName="h-9 border-b-0"
        className="h-9 py-0"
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
