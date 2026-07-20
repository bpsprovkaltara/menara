"use client";

import { useState } from "react";
import { SelectInput } from "@/components/forms/inputs";
import {
  JENIS_JABATAN_LABELS,
  STATUS_KEPEGAWAIAN_LABELS,
} from "@/shared/constants";
import { useFilterNavigation } from "@/shared/hooks/use-filter-navigation";
import { FilterBar } from "@bpsprovkaltara/design-system";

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

  const filterActive = hasFilter("search", "unitKerjaId", "jenisJabatan", "statusKepegawaian");

  return (
    <FilterBar onReset={filterActive ? reset : undefined} onSubmit={() => navigate({ search })} filters={[
      { type: "search", id: "pegawai-search", label: "Cari", value: search, onChange: setSearch, placeholder: "Cari nama / NIP / jabatan…" },
      { type: "custom", id: "pegawai-satker", label: "Satker", content: <SelectInput
          className="w-auto"
          value={sp.get("unitKerjaId") ?? ""}
          onChange={(e) => navigate({ unitKerjaId: e.target.value })}
        >
          <option value="">Semua Satker</option>
          {satkerOptions.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nama}
            </option>
          ))}
        </SelectInput> },
      { type: "custom", id: "pegawai-jenis", label: "Jenis Jabatan", content: <SelectInput
          className="w-auto"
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
          className="w-auto"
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
  );
}
