"use client";

import { useState, type ReactNode } from "react";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import { SelectInput } from "@/presentation/components/forms/inputs";
import { useFilterNavigation } from "@/presentation/hooks/use-filter-navigation";
import { ListToolbar, type ListToolbarActiveFilter } from "@/presentation/components/patterns/list-toolbar";
import {
  SatkerFilterChips,
  type SatkerChipItem,
} from "@/presentation/components/app/satker-filter-chips";
import { STATUS_OPTIONS } from "./kesehatan-data-options";

interface SatkerOption {
  id: string;
  name: string;
}

/** Kartu filter status data di atas kartu tabel; filter hidup di URL. */
export function KesehatanDataFilterBar({
  satkerOptions,
  summary,
}: {
  satkerOptions: SatkerOption[];
  summary?: ReactNode;
}) {
  const { navigate, reset, hasFilter, sp } = useFilterNavigation(
    "/pegawai/status-data"
  );
  const tahunParam = sp.get("tahun") ?? "";
  const [tahun, setTahun] = useState(tahunParam);

  const satkerIdParam = sp.get("satkerId") ?? null;
  const satkerChips: SatkerChipItem[] = [
    { id: null, nama: "Seluruh Kalimantan Utara", label: "Seluruh Kaltara" },
    ...satkerOptions.map((s) => ({ id: s.id, nama: s.name })),
  ];

  const search = sp.get("search") ?? "";
  const status = sp.get("status") ?? "";
  const activeFilters: ListToolbarActiveFilter[] = [];
  if (search) activeFilters.push({ key: "search", label: `Cari: ${search}`, onRemove: () => navigate({ search: "" }) });
  if (tahunParam) activeFilters.push({ key: "tahun", label: `Tahun: ${tahunParam}`, onRemove: () => navigate({ tahun: "" }) });
  if (status) activeFilters.push({ key: "status", label: `Status: ${STATUS_OPTIONS.find((o) => o.value === status)?.label ?? status}`, onRemove: () => navigate({ status: "" }) });

  return (
    <ListToolbar
      // Tanpa `key`: kotak cari (live) mengikuti URL sendiri saat tidak difokus; remount membuang fokus.
      summary={summary}
      chips={
        <SatkerFilterChips
          nowrap
          items={satkerChips}
          selectedId={satkerIdParam}
          onSelect={(id) => navigate({ satkerId: id ?? "" })}
        />
      }
      search={{
        label: "Cari pegawai",
        placeholder: "Cari nama, NIP, atau jabatan…",
        defaultValue: search,
        live: true,
        onSubmit: (value, { live }) => navigate({ search: value }, { replace: live }),
      }}
      activeFilters={activeFilters}
      onReset={hasFilter("search", "satkerId", "tahun", "status") ? reset : undefined}
      filters={
        <>
          <div className="space-y-1.5">
            <Label htmlFor="kesehatan-tahun">Tahun</Label>
            <Input
              id="kesehatan-tahun"
              type="number"
              min={2000}
              max={2200}
              value={tahun}
              onChange={(e) => setTahun(e.target.value)}
              onBlur={() => navigate({ tahun })}
              onKeyDown={(e) => {
                if (e.key === "Enter") navigate({ tahun });
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="kesehatan-status">Status</Label>
            <SelectInput
              id="kesehatan-status"
              value={status}
              onChange={(e) => navigate({ status: e.target.value })}
            >
              <option value="">Semua status</option>
              {STATUS_OPTIONS.map((opsi) => (
                <option key={opsi.value} value={opsi.value}>
                  {opsi.label}
                </option>
              ))}
            </SelectInput>
          </div>
        </>
      }
    />
  );
}
