"use client";

import { useMemo } from "react";
import { EChart } from "@/presentation/components/charts/echart";
import { fmtAngka } from "@/presentation/components/charts/chart-theme";
import { useChartTokens } from "@/presentation/components/charts/use-chart-tokens";
import type { RankingBaris } from "@/core/use-cases/kelayakan/RankingKelayakan";
import { buildTopSkorOption } from "./top-skor-option";

const TINGGI_BARIS = 34;

/**
 * Horizontal bar top-10 skor kelayakan. Tinggi mengikuti jumlah baris;
 * aria-label menyebut pegawai teratas dan rata-rata untuk pembaca layar.
 */
export function TopSkorChart({
  baris,
  rataRata,
}: {
  baris: RankingBaris[];
  rataRata: number;
}) {
  const tokens = useChartTokens();
  const top10 = useMemo(() => baris.filter((b) => b.rank <= 10), [baris]);
  const option = useMemo(
    () => (tokens ? buildTopSkorOption(top10, rataRata, tokens) : null),
    [top10, rataRata, tokens],
  );
  const tinggi = Math.max(220, top10.length * TINGGI_BARIS + 40);
  const teratas = top10[0];
  const aria = teratas
    ? `Top ${top10.length} skor kelayakan. Tertinggi ${teratas.namaLengkap} dengan ${teratas.totalPoin} poin; rata-rata ${fmtAngka(rataRata, 1)}.`
    : "Top skor kelayakan kosong.";

  if (!option) return <div style={{ height: tinggi }} aria-hidden />;

  return <EChart option={option} ariaLabel={aria} style={{ height: tinggi, width: "100%" }} />;
}
