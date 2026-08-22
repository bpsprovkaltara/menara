"use client";

import { useState } from "react";
import { DashboardHero } from "./dashboard-hero";
import { KomposisiPanels } from "./komposisi-panels";
import type { PemenuhanSlice } from "./dashboard-presenters";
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
  pemenuhanTotal,
  pemenuhanPerSatker,
  tahunAbk,
  showQuickActions,
}: {
  sapaan: string;
  namaUser: string;
  satkerList: SatkerInfo[];
  totalAgregat: SatkerAgregat;
  perSatker: Record<string, SatkerAgregat>;
  pemenuhanTotal: PemenuhanSlice;
  pemenuhanPerSatker: Record<string, PemenuhanSlice>;
  tahunAbk: number | null;
  /** Flag saja — daftar aksi didefinisikan di dashboard-hero.tsx (LucideIcon
      tidak bisa diserialisasi server→client). */
  showQuickActions?: boolean;
}) {
  const [satkerId, setSatkerId] = useState<string | null>(null);
  const agregat = satkerId ? (perSatker[satkerId] ?? totalAgregat) : totalAgregat;
  // Beda dengan fallback agregat di atas: satker tanpa data ABK harus tampil
  // sebagai empty state (null), bukan diam-diam menampilkan angka provinsi.
  const pemenuhan = satkerId ? (pemenuhanPerSatker[satkerId] ?? null) : pemenuhanTotal;

  // Rentang jumlah pegawai lintas seluruh cakupan (Kaltara + tiap satker) —
  // dasar skala log donut hero, dihitung sekali terlepas dari cakupan yang
  // sedang dipilih supaya ganti satker tidak menggeser skala itu sendiri.
  const totalSemuaCakupan = [totalAgregat.total, ...Object.values(perSatker).map((s) => s.total)];
  const rentangTotal = {
    min: Math.min(...totalSemuaCakupan),
    max: Math.max(...totalSemuaCakupan),
  };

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
          pemenuhan={pemenuhan}
          tahunAbk={tahunAbk}
          showQuickActions={showQuickActions}
          rentangTotal={rentangTotal}
        />
      </div>
      <div>
        <KomposisiPanels agregat={agregat} satkerKey={satkerId ?? "kaltara"} />
      </div>
    </div>
  );
}
