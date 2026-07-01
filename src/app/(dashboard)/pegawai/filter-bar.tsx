"use client";

import { useState } from "react";
import { Input } from "@bpsprovkaltara/design-system";
import { SelectInput } from "@/components/forms/inputs";
import {
  JENIS_JABATAN_LABELS,
  STATUS_KEPEGAWAIAN_LABELS,
} from "@/shared/constants";
import { useFilterNavigation } from "@/shared/hooks/use-filter-navigation";
import { FilterToolbar } from "@/components/ui/filter-toolbar";
import { PegawaiCreateButton } from "./pegawai-create-button";
import { PegawaiSyncButton } from "./pegawai-sync-button";
import type { PegawaiFormOptions } from "./pegawai-form-shared";

interface SatkerOption {
  id: string;
  nama: string;
}

export function PegawaiFilterBar({
  satkerOptions,
  canWrite = false,
  formOptions,
}: {
  satkerOptions: SatkerOption[];
  canWrite?: boolean;
  formOptions?: PegawaiFormOptions;
}) {
  const { navigate, reset, hasFilter, sp } = useFilterNavigation("/pegawai");
  const [search, setSearch] = useState(sp.get("search") ?? "");

  const filterActive = hasFilter("search", "unitKerjaId", "jenisJabatan", "statusKepegawaian");

  return (
    <FilterToolbar
      hasFilter={filterActive}
      onReset={reset}
      actions={
        canWrite && formOptions ? (
          <>
            <PegawaiSyncButton />
            <PegawaiCreateButton options={formOptions} />
          </>
        ) : null
      }
    >
      <FilterToolbar.Field label="Cari">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigate({ search });
          }}
        >
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama / NIP / jabatan..."
            className="w-64"
          />
        </form>
      </FilterToolbar.Field>

      <FilterToolbar.Field label="Satker">
        <SelectInput
          className="w-auto"
          value={sp.get("unitKerjaId") ?? ""}
          onChange={(e) => navigate({ unitKerjaId: e.target.value })}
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

      <FilterToolbar.Field label="Status">
        <SelectInput
          className="w-auto"
          value={sp.get("statusKepegawaian") ?? ""}
          onChange={(e) => navigate({ statusKepegawaian: e.target.value })}
        >
          <option value="">Semua Status</option>
          {Object.entries(STATUS_KEPEGAWAIAN_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </SelectInput>
      </FilterToolbar.Field>
    </FilterToolbar>
  );
}
