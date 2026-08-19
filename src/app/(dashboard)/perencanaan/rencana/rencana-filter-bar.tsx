"use client";

import { useState } from "react";
import { useFilterNavigation } from "@/shared/hooks/use-filter-navigation";
import { PageFilterBar } from "@/components/ui/page-filter-bar";

/** Search bar nama/nip pegawai untuk halaman detail periode — satker sudah
 * dipilih lewat rail terpisah, tahun sudah dipin oleh periode itu sendiri. */
export function RencanaFilterBar({ basePath }: { basePath: string }) {
  const { navigate, reset, hasFilter, sp } = useFilterNavigation(basePath);
  const [search, setSearch] = useState(sp.get("search") ?? "");
  const filterActive = hasFilter("search");

  return (
    <PageFilterBar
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
      ]}
    />
  );
}
