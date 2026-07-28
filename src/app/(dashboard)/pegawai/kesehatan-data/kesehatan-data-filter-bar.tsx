"use client";

import { useState } from "react";
import { Input } from "@bpsprovkaltara/design-system";
import { PageFilterBar } from "@/components/ui/page-filter-bar";
import { SelectInput } from "@/components/forms/inputs";
import { useFilterNavigation } from "@/shared/hooks/use-filter-navigation";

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
    <PageFilterBar onReset={hasFilter("search", "satkerId", "tahun") ? reset : undefined} onSubmit={() => navigate({ search })} filters={[
      { type: "search", id: "kesehatan-search", label: "Cari", value: search, onChange: setSearch, placeholder: "Cari nama, NIP, atau jabatan" },
      { type: "custom", id: "kesehatan-satker", label: "Satker", content: <SelectInput
          value={sp.get("satkerId") ?? ""}
          onChange={(e) => navigate({ satkerId: e.target.value })}
        >
          <option value="">Semua satker</option>
          {satkerOptions.map((satker) => (
            <option key={satker.id} value={satker.id}>
              {satker.kodeBps} - {satker.name}
            </option>
          ))}
        </SelectInput> },
      { type: "custom", id: "kesehatan-tahun", label: "Tahun", content: <Input
          type="number"
          min={2000}
          max={2200}
          value={tahun}
          onChange={(e) => setTahun(e.target.value)}
          onBlur={() => navigate({ tahun })}
        /> },
    ]} />
  );
}
