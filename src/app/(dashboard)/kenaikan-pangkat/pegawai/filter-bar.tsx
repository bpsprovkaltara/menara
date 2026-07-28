"use client";

import { useState } from "react";
import { SelectInput } from "@/components/forms/inputs";
import { useFilterNavigation } from "@/shared/hooks/use-filter-navigation";
import { PageFilterBar } from "@/components/ui/page-filter-bar";

export function PakPegawaiFilterBar({
  satkerOptions,
}: {
  satkerOptions: { id: string; nama: string }[];
}) {
  const { navigate, reset, hasFilter, sp } = useFilterNavigation("/kenaikan-pangkat/pegawai");
  const [search, setSearch] = useState(sp.get("search") ?? "");

  const filterActive = hasFilter("search", "satkerId");

  return (
    <PageFilterBar
      columns={2}
      onReset={filterActive ? reset : undefined}
      onSubmit={() => navigate({ search })}
      filters={[
        { type: "search", id: "pak-pegawai-search", label: "Cari", value: search, onChange: setSearch, placeholder: "Cari nama / NIP…" },
        { type: "custom", id: "pak-pegawai-satker", label: "Satker", content: <SelectInput
          value={sp.get("satkerId") ?? ""}
          onChange={(e) => navigate({ satkerId: e.target.value })}
        >
          <option value="">Semua Satker</option>
          {satkerOptions.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nama}
            </option>
          ))}
        </SelectInput> },
      ]}
    />
  );
}
