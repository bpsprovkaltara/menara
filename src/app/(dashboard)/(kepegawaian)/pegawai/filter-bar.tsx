"use client";

import { useState } from "react";
import { SelectInput } from "@/presentation/components/forms/inputs";
import {
  JENIS_JABATAN_LABELS,
  STATUS_KEPEGAWAIAN_LABELS,
} from "@/shared/constants";
import { useFilterNavigation } from "@/presentation/hooks/use-filter-navigation";
import { FilterBar } from "@/presentation/components/ui/filter-bar";
import {
  SatkerFilterChips,
  type SatkerChipItem,
} from "@/presentation/components/app/satker-filter-chips";

interface SatkerOption {
  id: string;
  nama: string;
}

export function PegawaiFilterBar({
  satkerOptions,
}: {
  satkerOptions: SatkerOption[];
}) {
  const { navigate, reset, hasFilter, sp } = useFilterNavigation("/pegawai");
  const [search, setSearch] = useState(sp.get("search") ?? "");

  // Param satker di halaman ini bernama `unitKerjaId` (bukan `satkerId`).
  // Kontrak server tidak diubah; hanya tampilannya yang diseragamkan ke chips.
  const satkerIdParam = sp.get("unitKerjaId") ?? null;
  const satkerChips: SatkerChipItem[] = [
    { id: null, nama: "Seluruh Kalimantan Utara", label: "Seluruh Kaltara" },
    ...satkerOptions.map((s) => ({ id: s.id, nama: s.nama })),
  ];

  const filterActive = hasFilter("search", "unitKerjaId", "jenisJabatan", "statusKepegawaian");

  return (
    <>
      <SatkerFilterChips
        label="Satuan Kerja"
        items={satkerChips}
        selectedId={satkerIdParam}
        onSelect={(id) => navigate({ unitKerjaId: id ?? "" })}
      />
      <FilterBar variant="surface" columns={3} onReset={filterActive ? reset : undefined} onSubmit={() => navigate({ search })} filters={[
        { type: "search", id: "pegawai-search", label: "Cari", value: search, onChange: setSearch, placeholder: "Cari nama / NIP / jabatan…" },
        { type: "custom", id: "pegawai-jenis", label: "Jenis Jabatan", content: <SelectInput
          aria-label="Jenis Jabatan"
          value={sp.get("jenisJabatan") ?? ""}
          onChange={(e) => navigate({ jenisJabatan: e.target.value })}
        >
          <option value="">Semua Jenis</option>
          {Object.entries(JENIS_JABATAN_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </SelectInput> },
        { type: "custom", id: "pegawai-status", label: "Status", content: <SelectInput
          aria-label="Status"
          value={sp.get("statusKepegawaian") ?? ""}
          onChange={(e) => navigate({ statusKepegawaian: e.target.value })}
        >
          <option value="">Semua Status</option>
          {Object.entries(STATUS_KEPEGAWAIAN_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </SelectInput> },
      ]} />
    </>
  );
}
