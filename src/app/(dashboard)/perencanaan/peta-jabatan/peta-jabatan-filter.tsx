"use client";

import { useState } from "react";
import { SelectInput } from "@/components/forms/inputs";
import { FilterBar } from "@bpsprovkaltara/design-system";
import type { PetaJabatanStatus } from "@/core/use-cases/abk/PetaJabatan";
import { useFilterNavigation } from "@/shared/hooks/use-filter-navigation";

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
  satkerOptions,
}: {
  tahunTersedia: number[];
  satkerOptions: Array<{ id: string; nama: string; kode: string | null }>;
}) {
  const { navigate, reset, hasFilter, sp } = useFilterNavigation(
    "/perencanaan/peta-jabatan"
  );
  const [search, setSearch] = useState(sp.get("search") ?? "");

  return (
    <FilterBar
      onReset={hasFilter("tahun", "satkerId", "search", "status") ? reset : undefined}
      onSubmit={() => navigate({ search })}
      className="mb-6"
      filters={[
        { type: "search", id: "peta-search", label: "Cari", value: search, onChange: setSearch, placeholder: "Cari pegawai, NIP, atau jabatan..." },
        { type: "custom", id: "peta-tahun", label: "Tahun", content: <SelectInput
          className="w-auto min-w-28"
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
        { type: "custom", id: "peta-satker", label: "Satuan Kerja", content: <SelectInput
          className="w-auto min-w-56 max-w-80"
          value={sp.get("satkerId") ?? ""}
          onChange={(event) => navigate({ satkerId: event.target.value })}
        >
          <option value="">Semua Satker</option>
          {satkerOptions.map((satker) => (
            <option key={satker.id} value={satker.id}>
              {satker.kode ? `${satker.kode} - ` : ""}
              {satker.nama}
            </option>
          ))}
        </SelectInput> },
        { type: "custom", id: "peta-status", label: "Status Pemetaan", content: <SelectInput
          className="w-auto min-w-44"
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
      ]}
    />
  );
}
