"use client";

import { useState } from "react";
import { Input } from "@/presentation/components/ui/input";
import { FilterBar } from "@/presentation/components/ui/filter-bar";
import { SelectInput } from "@/presentation/components/forms/inputs";
import { useFilterNavigation } from "@/presentation/hooks/use-filter-navigation";
import {
  SatkerFilterChips,
  type SatkerChipItem,
} from "@/presentation/components/app/satker-filter-chips";
import { STATUS_OPTIONS } from "./kesehatan-data-options";

interface SatkerOption {
  id: string;
  name: string;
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

  const satkerIdParam = sp.get("satkerId") ?? null;
  const satkerChips: SatkerChipItem[] = [
    { id: null, nama: "Seluruh Kalimantan Utara", label: "Seluruh Kaltara" },
    ...satkerOptions.map((s) => ({ id: s.id, nama: s.name })),
  ];

  return (
    <>
      <SatkerFilterChips
        label="Satuan Kerja"
        items={satkerChips}
        selectedId={satkerIdParam}
        onSelect={(id) => navigate({ satkerId: id ?? "" })}
      />
      <FilterBar variant="surface" onReset={hasFilter("search", "satkerId", "tahun", "status") ? reset : undefined} onSubmit={() => navigate({ search })} filters={[
        { type: "search", id: "kesehatan-search", label: "Cari", value: search, onChange: setSearch, placeholder: "Cari nama, NIP, atau jabatan" },
        { type: "custom", id: "kesehatan-tahun", label: "Tahun", content: <Input
          type="number"
          min={2000}
          max={2200}
          value={tahun}
          onChange={(e) => setTahun(e.target.value)}
          onBlur={() => navigate({ tahun })}
        /> },
        { type: "custom", id: "kesehatan-status", label: "Status", content: <SelectInput
          value={sp.get("status") ?? ""}
          onChange={(e) => navigate({ status: e.target.value })}
        >
          <option value="">Semua status</option>
          {STATUS_OPTIONS.map((status) => (
            <option key={status.value} value={status.value}>
              {status.label}
            </option>
          ))}
        </SelectInput> },
      ]} />
    </>
  );
}
