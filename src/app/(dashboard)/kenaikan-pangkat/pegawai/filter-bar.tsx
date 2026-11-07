"use client";

import { useState } from "react";
import { useFilterNavigation } from "@/presentation/hooks/use-filter-navigation";
import { FilterBar } from "@/presentation/components/ui/filter-bar";
import {
  SatkerFilterChips,
  type SatkerChipItem,
} from "@/presentation/components/app/satker-filter-chips";

export function PakPegawaiFilterBar({
  satkerOptions,
}: {
  satkerOptions: { id: string; nama: string }[];
}) {
  const { navigate, reset, hasFilter, sp } = useFilterNavigation("/kenaikan-pangkat/pegawai");
  const [search, setSearch] = useState(sp.get("search") ?? "");

  const satkerIdParam = sp.get("satkerId") ?? null;
  const satkerChips: SatkerChipItem[] = [
    { id: null, nama: "Seluruh Kalimantan Utara", label: "Seluruh Kaltara" },
    ...satkerOptions.map((s) => ({ id: s.id, nama: s.nama })),
  ];

  const filterActive = hasFilter("search", "satkerId");

  return (
    <>
      <SatkerFilterChips
        label="Satuan Kerja"
        items={satkerChips}
        selectedId={satkerIdParam}
        onSelect={(id) => navigate({ satkerId: id ?? "" })}
      />
      <FilterBar variant="surface"
        onReset={filterActive ? reset : undefined}
        onSubmit={() => navigate({ search })}
        filters={[
          { type: "search", id: "pak-pegawai-search", label: "Cari", value: search, onChange: setSearch, placeholder: "Cari nama / NIP…" },
        ]}
      />
    </>
  );
}
