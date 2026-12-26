"use client";

import type { ReactNode } from "react";
import { useFilterNavigation } from "@/presentation/hooks/use-filter-navigation";
import { ListToolbar, type ListToolbarActiveFilter } from "@/presentation/components/patterns/list-toolbar";

/** Kartu cari pegawai unit KEPALA di atas kartu tabel; param `search` hidup di URL. */
export function KepalaPegawaiFilterBar({ summary }: { summary?: ReactNode }) {
  const { navigate, reset, hasFilter, sp } = useFilterNavigation("/kepala/pegawai");

  const search = sp.get("search") ?? "";
  const activeFilters: ListToolbarActiveFilter[] = search
    ? [{ key: "search", label: `Cari: ${search}`, onRemove: () => navigate({ search: "" }) }]
    : [];

  return (
    <ListToolbar
      // Tanpa `key={search}`: kotak cari (live) mengikuti URL sendiri saat tidak difokus; remount membuang fokus.
      summary={summary}
      search={{
        label: "Cari pegawai",
        placeholder: "Cari nama / NIP…",
        defaultValue: search,
        live: true,
        onSubmit: (value, { live }) => navigate({ search: value }, { replace: live }),
      }}
      activeFilters={activeFilters}
      onReset={hasFilter("search") ? reset : undefined}
    />
  );
}
