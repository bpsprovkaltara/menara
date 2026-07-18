"use client";

import { useState } from "react";
import { Input } from "@bpsprovkaltara/design-system";
import { SelectInput } from "@/components/forms/inputs";
import { useFilterNavigation } from "@/shared/hooks/use-filter-navigation";
import { FilterToolbar } from "@/components/ui/filter-toolbar";

interface SatkerOption {
  id: string;
  name: string;
  kodeBps: string | null;
}

export function KesehatanDataFilterBar({
  satkerOptions,
}: {
  satkerOptions: SatkerOption[];
}) {
  const { navigate, reset, hasFilter, sp } = useFilterNavigation(
    "/pegawai/status-data"
  );
  const [search, setSearch] = useState(sp.get("search") ?? "");
  const [tahun, setTahun] = useState(sp.get("tahun") ?? "");

  return (
    <FilterToolbar hasFilter={hasFilter("search", "satkerId", "tahun")} onReset={reset}>
      <FilterToolbar.Search
        value={search}
        onChange={setSearch}
        onSubmit={() => navigate({ search })}
        placeholder="Cari nama, NIP, atau jabatan"
      />

      <FilterToolbar.Field label="Satker">
        <SelectInput
          className="w-auto"
          value={sp.get("satkerId") ?? ""}
          onChange={(e) => navigate({ satkerId: e.target.value })}
        >
          <option value="">Semua satker</option>
          {satkerOptions.map((satker) => (
            <option key={satker.id} value={satker.id}>
              {satker.kodeBps} - {satker.name}
            </option>
          ))}
        </SelectInput>
      </FilterToolbar.Field>

      <FilterToolbar.Field label="Tahun">
        <Input
          type="number"
          min={2000}
          max={2200}
          value={tahun}
          onChange={(e) => setTahun(e.target.value)}
          onBlur={() => navigate({ tahun })}
          className="w-24"
        />
      </FilterToolbar.Field>
    </FilterToolbar>
  );
}
