"use client";

import { useState } from "react";
import { Input } from "@bpsprovkaltara/design-system";
import { PageFilterBar } from "@/components/ui/page-filter-bar";
import { SelectInput } from "@/components/forms/inputs";
import { useFilterNavigation } from "@/shared/hooks/use-filter-navigation";
import {
  SatkerFilterChips,
  type SatkerChipItem,
} from "@/components/ui/satker-filter-chips";
import { MODUL_OPTIONS, STATUS_OPTIONS } from "./kesehatan-data-options";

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

  // Label chip menyertakan kode BPS (mis. "6500 - Bulungan") sebagaimana
  // dropdown lama; opsi "semua" memakai label standar SatkerFilterChips.
  const satkerIdParam = sp.get("satkerId") ?? null;
  const satkerChips: SatkerChipItem[] = [
    { id: null, nama: "Seluruh Kalimantan Utara", label: "Seluruh Kaltara" },
    ...satkerOptions.map((s) => ({
      id: s.id,
      nama: s.name,
      label: s.kodeBps ? `${s.kodeBps} - ${s.name}` : s.name,
    })),
  ];

  return (
    <>
      <SatkerFilterChips
        label="Satuan Kerja"
        items={satkerChips}
        selectedId={satkerIdParam}
        onSelect={(id) => navigate({ satkerId: id ?? "" })}
      />
      <PageFilterBar onReset={hasFilter("search", "satkerId", "tahun", "modul", "status") ? reset : undefined} onSubmit={() => navigate({ search })} filters={[
        { type: "search", id: "kesehatan-search", label: "Cari", value: search, onChange: setSearch, placeholder: "Cari nama, NIP, atau jabatan" },
        { type: "custom", id: "kesehatan-tahun", label: "Tahun", content: <Input
          type="number"
          min={2000}
          max={2200}
          value={tahun}
          onChange={(e) => setTahun(e.target.value)}
          onBlur={() => navigate({ tahun })}
        /> },
        { type: "custom", id: "kesehatan-modul", label: "Modul", content: <SelectInput
          value={sp.get("modul") ?? ""}
          onChange={(e) => navigate({ modul: e.target.value })}
        >
          <option value="">Semua modul</option>
          {MODUL_OPTIONS.map((modul) => (
            <option key={modul.value} value={modul.value}>
              {modul.label}
            </option>
          ))}
        </SelectInput> },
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
