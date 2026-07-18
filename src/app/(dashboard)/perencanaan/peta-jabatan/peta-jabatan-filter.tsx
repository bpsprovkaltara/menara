"use client";

import { useState } from "react";
import { SelectInput } from "@/components/forms/inputs";
import { FilterToolbar } from "@/components/ui/filter-toolbar";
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
    <FilterToolbar
      hasFilter={hasFilter("tahun", "satkerId", "search", "status")}
      onReset={reset}
      className="mb-6"
    >
      <FilterToolbar.Search
        value={search}
        onChange={setSearch}
        onSubmit={() => navigate({ search })}
        placeholder="Cari pegawai, NIP, atau jabatan..."
        className="w-full sm:w-72"
      />

      <FilterToolbar.Field label="Tahun">
        <SelectInput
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
        </SelectInput>
      </FilterToolbar.Field>

      <FilterToolbar.Field label="Satuan Kerja">
        <SelectInput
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
        </SelectInput>
      </FilterToolbar.Field>

      <FilterToolbar.Field label="Status Pemetaan">
        <SelectInput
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
        </SelectInput>
      </FilterToolbar.Field>
    </FilterToolbar>
  );
}
