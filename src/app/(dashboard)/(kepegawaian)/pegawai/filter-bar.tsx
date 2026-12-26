"use client";

import type { ReactNode } from "react";
import { SelectInput } from "@/presentation/components/forms/inputs";
import { Label } from "@/presentation/components/ui/label";
import {
  JENIS_JABATAN_LABELS,
  STATUS_KEPEGAWAIAN_LABELS,
} from "@/shared/constants";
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

/** Kartu filter daftar pegawai di atas kartu tabel; filter hidup di URL. */
export function PegawaiFilterBar({
  satkerOptions,
  summary,
  actions,
}: {
  satkerOptions: SatkerOption[];
  summary?: ReactNode;
  actions?: ReactNode;
}) {
  const { navigate, reset, hasFilter, sp } = useFilterNavigation("/pegawai");

  // Param satker di halaman ini bernama `unitKerjaId` (bukan `satkerId`).
  // Kontrak server tidak diubah; hanya tampilannya yang diseragamkan ke chips.
  const satkerIdParam = sp.get("unitKerjaId") ?? null;
  const satkerChips: SatkerChipItem[] = [
    { id: null, nama: "Seluruh Kalimantan Utara", label: "Seluruh Kaltara" },
    ...satkerOptions.map((s) => ({ id: s.id, nama: s.nama })),
  ];

  const jenis = sp.get("jenisJabatan") ?? "";
  const status = sp.get("statusKepegawaian") ?? "";
  const search = sp.get("search") ?? "";
  const activeFilters: ListToolbarActiveFilter[] = [];
  if (search) activeFilters.push({ key: "search", label: `Cari: ${search}`, onRemove: () => navigate({ search: "" }) });
  if (jenis) activeFilters.push({ key: "jenis", label: `Jenis: ${JENIS_JABATAN_LABELS[jenis as keyof typeof JENIS_JABATAN_LABELS] ?? jenis}`, onRemove: () => navigate({ jenisJabatan: "" }) });
  if (status) activeFilters.push({ key: "status", label: `Status: ${STATUS_KEPEGAWAIAN_LABELS[status as keyof typeof STATUS_KEPEGAWAIAN_LABELS] ?? status}`, onRemove: () => navigate({ statusKepegawaian: "" }) });

  const filterActive = hasFilter("search", "unitKerjaId", "jenisJabatan", "statusKepegawaian");

  return (
    <ListToolbar
      // Tanpa `key={search}`: cari langsung memperbarui URL tiap ketikan, dan
      // remount akan membuang fokus kotak cari. Kotak cari sendiri mengikuti
      // URL saat tidak difokus (Reset, hapus badge).
      summary={summary}
      actions={actions}
      chips={
        <SatkerFilterChips
          nowrap
          items={satkerChips}
          selectedId={satkerIdParam}
          onSelect={(id) => navigate({ unitKerjaId: id ?? "" })}
        />
      }
      search={{
        label: "Cari pegawai",
        placeholder: "Cari nama / NIP / username / jabatan…",
        defaultValue: search,
        live: true,
        onSubmit: (value, { live }) => navigate({ search: value }, { replace: live }),
      }}
      activeFilters={activeFilters}
      onReset={filterActive ? reset : undefined}
      filters={
        <>
          <div className="space-y-1.5">
            <Label htmlFor="pegawai-jenis">Jenis jabatan</Label>
            <SelectInput
              id="pegawai-jenis"
              value={jenis}
              onChange={(e) => navigate({ jenisJabatan: e.target.value })}
            >
              <option value="">Semua jenis</option>
              {Object.entries(JENIS_JABATAN_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </SelectInput>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pegawai-status">Status kepegawaian</Label>
            <SelectInput
              id="pegawai-status"
              value={status}
              onChange={(e) => navigate({ statusKepegawaian: e.target.value })}
            >
              <option value="">Semua status</option>
              {Object.entries(STATUS_KEPEGAWAIAN_LABELS).map(([key, label]) => (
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
