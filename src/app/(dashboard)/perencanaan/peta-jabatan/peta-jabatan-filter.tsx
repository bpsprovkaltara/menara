"use client";

import { useState } from "react";
import { SelectInput } from "@/presentation/components/forms/inputs";
import type { PetaJabatanStatus } from "@/core/use-cases/abk/PetaJabatan";
import { JENIS_JABATAN_LABELS } from "@/shared/constants";
import { useFilterNavigation } from "@/presentation/hooks/use-filter-navigation";
import { FilterBar } from "@/presentation/components/ui/filter-bar";

const STATUS_OPTIONS: Array<{ value: PetaJabatanStatus; label: string }> = [
  { value: "TERISI", label: "Terisi" },
  { value: "KOSONG", label: "Kosong" },
  { value: "BELUM_TERPETAKAN", label: "Belum Terpetakan" },
  { value: "KONFLIK", label: "Konflik Satker" },
  { value: "TUGAS_BELAJAR", label: "Tugas Belajar" },
  { value: "STATUS_TIDAK_LENGKAP", label: "Status Tidak Lengkap" },
];

export function PetaJabatanFilterBar({
  tahunTersedia,
}: {
  tahunTersedia: number[];
}) {
  const { navigate, reset, hasFilter, sp } = useFilterNavigation(
    "/perencanaan/peta-jabatan"
  );
  const [search, setSearch] = useState(sp.get("search") ?? "");

  return (
    <FilterBar variant="surface"
      columns={4}
      onReset={hasFilter("tahun", "search", "status", "jenisJabatan") ? reset : undefined}
      onSubmit={() => navigate({ search })}
      filters={[
        { type: "search", id: "peta-search", label: "Cari", value: search, onChange: setSearch, placeholder: "Cari pegawai, NIP, atau jabatan..." },
        { type: "custom", id: "peta-tahun", label: "Tahun", content: <SelectInput
          value={sp.get("tahun") ?? ""}
          onChange={(event) => navigate({ tahun: event.target.value })}
        >
          <option value="">Tahun aktif</option>
          {tahunTersedia.map((tahun) => (
            <option key={tahun} value={tahun}>
              {tahun}
            </option>
          ))}
        </SelectInput> },
        { type: "custom", id: "peta-status", label: "Status Pemetaan", content: <SelectInput
          value={sp.get("status") ?? ""}
          onChange={(event) => navigate({ status: event.target.value })}
        >
          <option value="">Semua Status</option>
          {STATUS_OPTIONS.map((status) => (
            <option key={status.value} value={status.value}>
              {status.label}
            </option>
          ))}
        </SelectInput> },
        { type: "custom", id: "peta-jenis", label: "Jenis Jabatan", content: <SelectInput
          value={sp.get("jenisJabatan") ?? ""}
          onChange={(event) => navigate({ jenisJabatan: event.target.value })}
        >
          <option value="">Semua Jenis</option>
          {Object.entries(JENIS_JABATAN_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectInput> },
      ]}
    />
  );
}
