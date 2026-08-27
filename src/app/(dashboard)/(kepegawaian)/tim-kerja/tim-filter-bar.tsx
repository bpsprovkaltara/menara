"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { useFilterNavigation } from "@/shared/hooks/use-filter-navigation";
import { SatkerFilterChips } from "@/components/ui/satker-filter-chips";
import type { TimKerjaFormOptions } from "./tim-form-shared";

interface TimFilterBarProps {
  options: TimKerjaFormOptions;
  selectedSatkerId?: string | null;
}

export function TimFilterBar({ options, selectedSatkerId }: TimFilterBarProps) {
  const { navigate, reset, hasFilter, sp } = useFilterNavigation("/tim-kerja");
  const [q, setQ] = useState(sp.get("q") ?? "");

  return (
    <div className="space-y-3">
      <SatkerFilterChips
        label="Satker"
        items={options.unitKerja.map((s) => ({ id: s.id, nama: s.nama }))}
        selectedId={selectedSatkerId ?? null}
        onSelect={(id) => navigate({ unitKerjaId: id ?? "" })}
      />
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[200px] space-y-1">
          <label htmlFor="q" className="text-xs text-muted-foreground">Cari tim</label>
          <div className="relative">
            <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id="q"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") navigate({ q });
              }}
              placeholder="Nama tim…"
              className="w-full rounded-md border bg-background pl-8 pr-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="fungsiTimId" className="text-xs text-muted-foreground">Fungsi</label>
          <select
            id="fungsiTimId"
            defaultValue={sp.get("fungsiTimId") ?? ""}
            onChange={(e) => navigate({ fungsiTimId: e.target.value })}
            className="rounded-md border bg-background px-3 py-2 text-sm"
          >
            <option value="">Semua fungsi</option>
            {options.fungsi.map((f) => (
              <option key={f.id} value={f.id}>{f.kode} — {f.nama}</option>
            ))}
          </select>
        </div>

        {hasFilter("q", "fungsiTimId", "unitKerjaId") && (
          <button
            type="button"
            onClick={reset}
            className="text-xs text-muted-foreground underline hover:text-foreground"
          >
            Reset filter
          </button>
        )}
      </div>
    </div>
  );
}
