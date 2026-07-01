"use client";

import { useState } from "react";
import { JENIS_JABATAN_LABELS } from "@/shared/constants";
import { TextInput, SelectInput } from "@/components/forms/inputs";
import { useFilterNavigation } from "@/shared/hooks/use-filter-navigation";
import { FilterToolbar } from "@/components/ui/filter-toolbar";

export function FormasiFilterBar({
  satkerOptions,
}: {
  satkerOptions: { id: string; nama: string }[];
}) {
  const { navigate, reset, hasFilter, sp } = useFilterNavigation("/perencanaan/formasi");
  const [search, setSearch] = useState(sp.get("search") ?? "");

  const filterActive = hasFilter("search", "satkerId", "jenisJabatan");

  return (
    <FilterToolbar hasFilter={filterActive} onReset={reset}>
      <FilterToolbar.Field label="Cari">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigate({ search });
          }}
        >
          <TextInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama jabatan…"
            className="w-64"
          />
        </form>
      </FilterToolbar.Field>

      <FilterToolbar.Field label="Satker">
        <SelectInput
          className="w-auto"
          value={sp.get("satkerId") ?? ""}
          onChange={(e) => navigate({ satkerId: e.target.value })}
        >
          <option value="">Semua Satker</option>
          {satkerOptions.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nama}
            </option>
          ))}
        </SelectInput>
      </FilterToolbar.Field>

      <FilterToolbar.Field label="Jenis Jabatan">
        <SelectInput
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
        </SelectInput>
      </FilterToolbar.Field>
    </FilterToolbar>
  );
}
