"use client";

import type { ReactNode } from "react";
import { useFilterNavigation } from "@/presentation/hooks/use-filter-navigation";
import { ListToolbar, type ListToolbarActiveFilter } from "@/presentation/components/patterns/list-toolbar";
import {
  SatkerFilterChips,
  type SatkerChipItem,
} from "@/presentation/components/app/satker-filter-chips";

/** Kartu filter profil mutasi per pegawai di atas kartu tabel; filter hidup di URL. */
export function MutasiPegawaiFilterBar({
  satkerOptions,
  summary,
}: {
  satkerOptions: { id: string; nama: string }[];
  summary?: ReactNode;
}) {
  const { navigate, reset, hasFilter, sp } = useFilterNavigation("/mutasi/pegawai");

  const satkerIdParam = sp.get("satkerId") ?? null;
  const satkerChips: SatkerChipItem[] = [
    { id: null, nama: "Seluruh Kalimantan Utara", label: "Seluruh Kaltara" },
    ...satkerOptions.map((s) => ({ id: s.id, nama: s.nama })),
  ];

  const search = sp.get("search") ?? "";
  const activeFilters: ListToolbarActiveFilter[] = search
    ? [{ key: "search", label: `Cari: ${search}`, onRemove: () => navigate({ search: "" }) }]
    : [];

  return (
    <ListToolbar
      // Tanpa `key={search}`: kotak cari (live) mengikuti URL sendiri saat tidak difokus; remount membuang fokus.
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
        placeholder: "Cari nama / NIP…",
        defaultValue: search,
        live: true,
        onSubmit: (value, { live }) => navigate({ search: value }, { replace: live }),
      }}
      activeFilters={activeFilters}
      onReset={hasFilter("search", "satkerId") ? reset : undefined}
    />
  );
}
