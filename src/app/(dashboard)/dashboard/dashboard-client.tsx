"use client";

import { useState } from "react";
import { DashboardHero } from "./dashboard-hero";
import { KomposisiPanels } from "./komposisi-panels";
import type {
  SatkerAgregat,
  SatkerInfo,
} from "@/core/use-cases/dashboard/RingkasanStatistikSDM";

/**
 * Parent client yang melift state `satkerId` — hero (chips) dan komposisi
 * (4 chart) berbagi satu sumber kebenaran, ganti satker terasa satu gerakan
 * tanpa round-trip server (server sudah hitung semua slice sekaligus).
 */
export function DashboardClient({
  sapaan,
  namaUser,
  satkerList,
  totalAgregat,
  perSatker,
  showQuickActions,
}: {
  sapaan: string;
  namaUser: string;
  satkerList: SatkerInfo[];
  totalAgregat: SatkerAgregat;
  perSatker: Record<string, SatkerAgregat>;
  /** Flag saja — daftar aksi didefinisikan di dashboard-hero.tsx (LucideIcon
      tidak bisa diserialisasi server→client). */
  showQuickActions?: boolean;
}) {
  const [satkerId, setSatkerId] = useState<string | null>(null);
  const agregat = satkerId ? (perSatker[satkerId] ?? totalAgregat) : totalAgregat;

  return (
    <div className="space-y-6">
      <div>
        <DashboardHero
          sapaan={sapaan}
          namaUser={namaUser}
          satkerList={satkerList}
          satkerId={satkerId}
          onSelectSatker={setSatkerId}
          agregat={agregat}
          showQuickActions={showQuickActions}
        />
      </div>
      <div>
        <h2 className="font-display mb-3 text-lg font-semibold text-content-primary">
          Komposisi Pegawai
        </h2>
        <KomposisiPanels agregat={agregat} satkerKey={satkerId ?? "kaltara"} />
      </div>
    </div>
  );
}
