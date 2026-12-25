"use client";

import type { ReactNode } from "react";
import { SelectInput } from "@/presentation/components/forms/inputs";
import { Label } from "@/presentation/components/ui/label";
import { JENIS_RENCANA_LABELS } from "@/shared/constants";
import { useFilterNavigation } from "@/presentation/hooks/use-filter-navigation";
import { ListToolbar, type ListToolbarActiveFilter } from "@/presentation/components/patterns/list-toolbar";
import {
  SatkerFilterChips,
  type SatkerChipItem,
} from "@/presentation/components/app/satker-filter-chips";

interface SatkerOption {
  id: string;
  nama: string;
}

/** Kartu filter rencana per periode (tahun dipin periode): chip satker, cari
 * nama/NIP, lalu Jabatan dan Jenis Rencana di popover Filter. */
export function RencanaFilterBar({
  basePath,
  satkerOptions,
  jabatanOptions,
  summary,
  actions,
}: {
  basePath: string;
  satkerOptions: SatkerOption[];
  jabatanOptions: string[];
  summary?: ReactNode;
  actions?: ReactNode;
}) {
  const { navigate, reset, hasFilter, sp } = useFilterNavigation(basePath);

  const satkerIdParam = sp.get("satkerId") ?? null;
  const satkerChips: SatkerChipItem[] = [
    { id: null, nama: "Semua Satker" },
    ...satkerOptions.map((s) => ({ id: s.id, nama: s.nama })),
  ];

  const search = sp.get("search") ?? "";
  const jabatan = sp.get("jabatan") ?? "";
  const jenis = sp.get("jenisRencana") ?? "";
  const activeFilters: ListToolbarActiveFilter[] = [];
  if (search) activeFilters.push({ key: "search", label: `Cari: ${search}`, onRemove: () => navigate({ search: "" }) });
  if (jabatan) activeFilters.push({ key: "jabatan", label: `Jabatan: ${jabatan}`, onRemove: () => navigate({ jabatan: "" }) });
  if (jenis) activeFilters.push({ key: "jenis", label: `Jenis: ${JENIS_RENCANA_LABELS[jenis as keyof typeof JENIS_RENCANA_LABELS] ?? jenis}`, onRemove: () => navigate({ jenisRencana: "" }) });

  return (
    <ListToolbar
      // Tanpa `key={search}`: kotak cari (live) mengikuti URL sendiri saat tidak difokus; remount membuang fokus.
      summary={summary}
      actions={actions}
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
        placeholder: "Cari nama / NIP pegawai…",
        defaultValue: search,
        live: true,
        onSubmit: (value, { live }) => navigate({ search: value }, { replace: live }),
      }}
      activeFilters={activeFilters}
      onReset={hasFilter("search", "satkerId", "jabatan", "jenisRencana") ? reset : undefined}
      filters={
        <>
          <div className="space-y-1.5">
            <Label htmlFor="rencana-jabatan">Jabatan</Label>
            <SelectInput
              id="rencana-jabatan"
              value={jabatan}
              onChange={(e) => navigate({ jabatan: e.target.value })}
            >
              <option value="">Semua jabatan</option>
              {jabatanOptions.map((j) => (
                <option key={j} value={j}>
                  {j}
                </option>
              ))}
            </SelectInput>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rencana-jenis">Jenis rencana</Label>
            <SelectInput
              id="rencana-jenis"
              value={jenis}
              onChange={(e) => navigate({ jenisRencana: e.target.value })}
            >
              <option value="">Semua jenis</option>
              {Object.entries(JENIS_RENCANA_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </SelectInput>
          </div>
        </>
      }
    />
  );
}
