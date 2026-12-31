"use client";

import { useState, type ReactNode } from "react";
import {
  SatkerFilterChips,
  type SatkerChipItem,
} from "@/presentation/components/app/satker-filter-chips";
import type {
  SatkerAgregat,
  SatkerInfo,
} from "@/core/use-cases/dashboard/RingkasanStatistikSDM";
import type { KebutuhanSatker } from "./dashboard-presenters";
import { JabatanGolonganCard } from "./jabatan-golongan-card";
import { KebutuhanCard } from "./kebutuhan-card";
import { UsiaCard } from "./usia-card";

/**
 * Pemegang state `satkerId`: chip cakupan dan baris papan kebutuhan memilih
 * satker yang sama, tanpa round-trip (server sudah mengirim semua slice).
 *
 * Papan kebutuhan tetap menampilkan semua satker dan hanya menandai yang
 * dipilih, karena gunanya membandingkan. `tindakan` tidak ikut tersaring:
 * angkanya selalu seluruh cakupan pengguna.
 */
export function DashboardClient({
  sapaan,
  namaUser,
  tanggal,
  cakupan,
  satkerList,
  totalAgregat,
  perSatker,
  kebutuhan,
  tahunAbk,
  hrefKebutuhan,
  tindakan,
}: {
  sapaan: string;
  namaUser: string;
  tanggal: string;
  cakupan: { nama: string; singkat: string };
  satkerList: SatkerInfo[];
  totalAgregat: SatkerAgregat;
  perSatker: Record<string, SatkerAgregat>;
  kebutuhan: KebutuhanSatker[];
  tahunAbk: number | null;
  hrefKebutuhan: string;
  tindakan: ReactNode;
}) {
  const [satkerId, setSatkerId] = useState<string | null>(null);
  // Satker ABK tanpa kode BPS tidak punya slice statistik, jadi tidak bisa dipilih.
  const pilih = (id: string | null) => setSatkerId(id && perSatker[id] ? id : null);
  const agregat = satkerId ? perSatker[satkerId] : totalAgregat;

  const chips: SatkerChipItem[] = [
    { id: null, nama: cakupan.nama, label: cakupan.singkat },
    ...satkerList.map((s) => ({
      id: s.id,
      nama: s.name,
      pemisah: s.jenisSatker === "PROVINSI",
    })),
  ];

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            {sapaan}, {namaUser}
          </h1>
          <p className="mt-0.5 text-sm text-content-secondary">{tanggal}</p>
        </div>
        {satkerList.length > 1 && (
          <fieldset className="min-w-0 max-w-full">
            <legend className="sr-only">Cakupan data</legend>
            <SatkerFilterChips
              variant="segmen"
              selectedId={satkerId}
              onSelect={pilih}
              items={chips}
            />
          </fieldset>
        )}
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_336px] min-[106.25rem]:grid-cols-[minmax(0,1fr)_400px]">
        <JabatanGolonganCard
          agregat={agregat}
          satkerKey={satkerId ?? "semua"}
          namaSatker={satkerList.find((s) => s.id === satkerId)?.name ?? null}
        />
        {tindakan}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.06fr)]">
        <UsiaCard agregat={agregat} satkerKey={satkerId ?? "semua"} />
        <KebutuhanCard
          baris={kebutuhan}
          satkerId={satkerId}
          onPilih={pilih}
          tahunAbk={tahunAbk}
          href={hrefKebutuhan}
        />
      </div>
    </div>
  );
}
