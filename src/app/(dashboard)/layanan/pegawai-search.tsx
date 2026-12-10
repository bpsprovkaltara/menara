"use client";

import { useState } from "react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/presentation/components/ui/command";

export type PegawaiSearchOption = { value: string; label: string };

/** Pencarian pegawai inline (dari picker Tim Kerja lama, dihapus bersama modulnya). */
export function PegawaiSearch({
  options,
  excludeIds,
  onSelect,
}: {
  options: PegawaiSearchOption[];
  excludeIds: string[];
  onSelect: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const cocok = options.filter((o) => !excludeIds.includes(o.value) && o.label.toLowerCase().includes(q));

  return (
    <Command
      shouldFilter={false}
      variant="inline"
      label="Cari pegawai"
      // Satu penanda fokus di kotak luar. `:focus-visible` global (bps-tokens.css) unlayered, jadi
      // outline input hanya kalah oleh `!`; ring wrapper terpotong overflow-hidden, jadi dimatikan.
      className="overflow-hidden rounded-md border border-border bg-background has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
    >
      <CommandInput
        value={query}
        onValueChange={setQuery}
        placeholder="Cari nama atau satuan kerja…"
        wrapperClassName="h-9 border-b-0 has-[:focus-visible]:ring-0"
        className="h-9 py-0 focus-visible:outline-none!"
      />
      <CommandList className="max-h-52">
        <CommandEmpty>Tidak ada pegawai yang cocok.</CommandEmpty>
        <CommandGroup>
          {cocok.map((o) => (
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
