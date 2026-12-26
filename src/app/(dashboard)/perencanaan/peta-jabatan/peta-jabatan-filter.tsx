"use client";

import type { ReactNode } from "react";
import { SelectInput } from "@/presentation/components/forms/inputs";
import { Label } from "@/presentation/components/ui/label";
import type { PetaJabatanStatus } from "@/core/use-cases/abk/PetaJabatan";
import { JENIS_JABATAN_LABELS } from "@/shared/constants";
import { useFilterNavigation } from "@/presentation/hooks/use-filter-navigation";
import { ListToolbar, type ListToolbarActiveFilter } from "@/presentation/components/patterns/list-toolbar";
import { SatkerFilterChips } from "@/presentation/components/app/satker-filter-chips";

const STATUS_OPTIONS: Array<{ value: PetaJabatanStatus; label: string }> = [
  { value: "TERISI", label: "Terisi" },
  { value: "KOSONG", label: "Kosong" },
  { value: "BELUM_TERPETAKAN", label: "Belum Terpetakan" },
  { value: "KONFLIK", label: "Konflik Satker" },
  { value: "TUGAS_BELAJAR", label: "Tugas Belajar" },
  { value: "STATUS_TIDAK_LENGKAP", label: "Status Tidak Lengkap" },
];

/** Kartu filter peta jabatan: chip satker (selalu satu terpilih), cari, lalu
 * Tahun, Status, dan Jenis di popover Filter. */
export function PetaJabatanFilterBar({
  tahunTersedia,
  satkerOptions,
  satkerAktif,
  summary,
  actions,
}: {
  tahunTersedia: number[];
  satkerOptions: { id: string; nama: string }[];
  satkerAktif: string | null;
  summary?: ReactNode;
  actions?: ReactNode;
}) {
  const { navigate, reset, hasFilter, sp } = useFilterNavigation(
    "/perencanaan/peta-jabatan"
  );

  const search = sp.get("search") ?? "";
  const tahun = sp.get("tahun") ?? "";
  const status = sp.get("status") ?? "";
  const jenis = sp.get("jenisJabatan") ?? "";
  const activeFilters: ListToolbarActiveFilter[] = [];
  if (search) activeFilters.push({ key: "search", label: `Cari: ${search}`, onRemove: () => navigate({ search: "" }) });
  if (tahun) activeFilters.push({ key: "tahun", label: `Tahun: ${tahun}`, onRemove: () => navigate({ tahun: "" }) });
  if (status) activeFilters.push({ key: "status", label: `Status: ${STATUS_OPTIONS.find((o) => o.value === status)?.label ?? status}`, onRemove: () => navigate({ status: "" }) });
  if (jenis) activeFilters.push({ key: "jenis", label: `Jenis: ${JENIS_JABATAN_LABELS[jenis as keyof typeof JENIS_JABATAN_LABELS] ?? jenis}`, onRemove: () => navigate({ jenisJabatan: "" }) });

  return (
    <ListToolbar
      // Tanpa `key={search}`: kotak cari (live) mengikuti URL sendiri saat tidak difokus; remount membuang fokus.
      summary={summary}
      actions={actions}
      chips={
        <SatkerFilterChips
          nowrap
          items={satkerOptions}
          selectedId={satkerAktif}
          onSelect={(id) => navigate({ satkerId: id ?? "" })}
        />
      }
      search={{
        label: "Cari peta jabatan",
        placeholder: "Cari pegawai, NIP, atau jabatan…",
        defaultValue: search,
        live: true,
        onSubmit: (value, { live }) => navigate({ search: value }, { replace: live }),
      }}
      activeFilters={activeFilters}
      onReset={hasFilter("tahun", "search", "status", "jenisJabatan") ? reset : undefined}
      filters={
        <>
          <div className="space-y-1.5">
            <Label htmlFor="peta-tahun">Tahun</Label>
            <SelectInput id="peta-tahun" value={tahun} onChange={(e) => navigate({ tahun: e.target.value })}>
              <option value="">Tahun aktif</option>
              {tahunTersedia.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </SelectInput>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="peta-status">Status pemetaan</Label>
            <SelectInput id="peta-status" value={status} onChange={(e) => navigate({ status: e.target.value })}>
              <option value="">Semua status</option>
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </SelectInput>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="peta-jenis">Jenis jabatan</Label>
            <SelectInput id="peta-jenis" value={jenis} onChange={(e) => navigate({ jenisJabatan: e.target.value })}>
              <option value="">Semua jenis</option>
              {Object.entries(JENIS_JABATAN_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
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
