"use client";

import { useState } from "react";
import { SelectInput } from "@/presentation/components/forms/inputs";
import { JENIS_RENCANA_LABELS } from "@/shared/constants";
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

/** Filter satker (chip, pola sama seperti halaman Pegawai) + search nama/nip
 * + dropdown Jabatan dan Jenis Rencana untuk halaman detail periode — tahun
 * sudah dipin oleh periode itu sendiri. `headerRight` (mis. tab switcher
 * periode) diletakkan sebaris dengan chips satker di sebelah kanan; saat
 * viewport sempit ia jatuh ke baris sendiri tetap rata kanan (flex-wrap +
 * ml-auto). */
export function RencanaFilterBar({
  basePath,
  satkerOptions,
  jabatanOptions,
  headerRight,
}: {
  basePath: string;
  satkerOptions: SatkerOption[];
  jabatanOptions: string[];
  headerRight?: React.ReactNode;
}) {
  const { navigate, reset, hasFilter, sp } = useFilterNavigation(basePath);
  const [search, setSearch] = useState(sp.get("search") ?? "");

  const satkerIdParam = sp.get("satkerId") ?? null;
  const satkerChips: SatkerChipItem[] = [
    { id: null, nama: "Semua Satker" },
    ...satkerOptions.map((s) => ({ id: s.id, nama: s.nama })),
  ];

  const filterActive = hasFilter("search", "satkerId", "jabatan", "jenisRencana");

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <SatkerFilterChips
          label="Satuan Kerja"
          items={satkerChips}
          selectedId={satkerIdParam}
          onSelect={(id) => navigate({ satkerId: id ?? "" })}
        />
        {headerRight && <div className="ml-auto min-w-0">{headerRight}</div>}
      </div>
      <FilterBar variant="surface"
        columns={3}
        onReset={filterActive ? reset : undefined}
        onSubmit={() => navigate({ search })}
        filters={[
          {
            type: "search",
            id: "rencana-pegawai-search",
            label: "Cari",
            value: search,
            onChange: setSearch,
            placeholder: "Cari nama / NIP pegawai…",
          },
          {
            type: "custom",
            id: "rencana-jabatan",
            label: "Jabatan",
            content: (
              <SelectInput
                value={sp.get("jabatan") ?? ""}
                onChange={(e) => navigate({ jabatan: e.target.value })}
              >
                <option value="">Semua Jabatan</option>
                {jabatanOptions.map((jabatan) => (
                  <option key={jabatan} value={jabatan}>
                    {jabatan}
                  </option>
                ))}
              </SelectInput>
            ),
          },
          {
            type: "custom",
            id: "rencana-jenis",
            label: "Jenis Rencana",
            content: (
              <SelectInput
                value={sp.get("jenisRencana") ?? ""}
                onChange={(e) => navigate({ jenisRencana: e.target.value })}
              >
                <option value="">Semua Jenis</option>
                {Object.entries(JENIS_RENCANA_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </SelectInput>
            ),
          },
        ]}
      />
    </>
  );
}
