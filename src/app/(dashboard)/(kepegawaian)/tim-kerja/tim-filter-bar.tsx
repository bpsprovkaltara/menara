"use client";

import { useState } from "react";
import { useFilterNavigation } from "@/presentation/hooks/use-filter-navigation";
import { SelectInput } from "@/presentation/components/forms/inputs";
import {
  SatkerFilterChips,
  type SatkerChipItem,
} from "@/presentation/components/app/satker-filter-chips";
import { JENIS_SATKER_OPTIONS, type TimKerjaFormOptions } from "./tim-form-shared";
import { FilterBar } from "@/presentation/components/ui/filter-bar";

interface TimFilterBarProps {
  options: TimKerjaFormOptions;
  selectedSatkerId?: string | null;
}

export function TimFilterBar({ options, selectedSatkerId }: TimFilterBarProps) {
  const { navigate, reset, hasFilter, sp } = useFilterNavigation("/tim-kerja");
  const [q, setQ] = useState(sp.get("q") ?? "");

  const satkerChips: SatkerChipItem[] = [
    { id: null, nama: "Seluruh Kalimantan Utara", label: "Seluruh Kaltara" },
    ...options.unitKerja.map((s) => ({ id: s.id, nama: s.nama })),
  ];

  return (
    <>
      <SatkerFilterChips
        label="Satuan Kerja"
        items={satkerChips}
        selectedId={selectedSatkerId ?? null}
        onSelect={(id) => navigate({ unitKerjaId: id ?? "" })}
      />
      <FilterBar variant="surface"
        onReset={
          hasFilter("q", "fungsiTimId", "unitKerjaId", "jenisSatker")
            ? reset
            : undefined
        }
        onSubmit={() => navigate({ q })}
        filters={[
          {
            type: "search",
            id: "tim-search",
            label: "Cari",
            value: q,
            onChange: setQ,
            placeholder: "Nama tim…",
          },
          {
            type: "custom",
            id: "tim-fungsi",
            label: "Fungsi",
            content: (
              <SelectInput
                value={sp.get("fungsiTimId") ?? ""}
                onChange={(e) => navigate({ fungsiTimId: e.target.value })}
              >
                <option value="">Semua fungsi</option>
                {options.fungsi.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.kode} — {f.nama}
                  </option>
                ))}
              </SelectInput>
            ),
          },
          {
            type: "custom",
            id: "tim-jenis-satker",
            label: "Jenis satker",
            content: (
              <SelectInput
                value={sp.get("jenisSatker") ?? ""}
                onChange={(e) => navigate({ jenisSatker: e.target.value })}
              >
                <option value="">Semua jenis</option>
                {JENIS_SATKER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </SelectInput>
            ),
          },
        ]}
      />
    </>
  );
}
