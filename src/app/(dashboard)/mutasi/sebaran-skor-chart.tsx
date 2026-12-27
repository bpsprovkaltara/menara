"use client";

import { useMemo } from "react";
import { EChart } from "@/presentation/components/charts/echart";
import { fmtAngka } from "@/presentation/components/charts/chart-theme";
import { useChartTokens } from "@/presentation/components/charts/use-chart-tokens";
import type { RankingBaris } from "@/core/use-cases/kelayakan/RankingKelayakan";
import { buildSebaranSkorOption, kelompokkanSkor } from "./sebaran-skor-option";

const TINGGI = 220;

/** Histogram sebaran skor seluruh pegawai dinilai, per rentang 5 poin. */
export function SebaranSkorChart({
  baris,
  rataRata,
}: {
  baris: RankingBaris[];
  rataRata: number;
}) {
  const tokens = useChartTokens();
  const rentang = useMemo(() => kelompokkanSkor(baris.map((b) => b.totalPoin)), [baris]);
  const option = useMemo(
    () => (tokens ? buildSebaranSkorOption(rentang, rataRata, tokens) : null),
    [rentang, rataRata, tokens],
  );
  const terbanyak = rentang.reduce((a, r) => (r.jumlah > a.jumlah ? r : a), rentang[0] ?? { dari: 0, sampai: 0, jumlah: 0 });

  return (
    <div data-grafik style={{ height: TINGGI }}>
      {option && (
        <EChart
          option={option}
          ariaLabel={`Sebaran skor ${baris.length} pegawai; terbanyak di rentang ${terbanyak.dari}–${terbanyak.sampai - 1} poin (${terbanyak.jumlah}); rata-rata ${fmtAngka(rataRata, 1)}.`}
          style={{ height: TINGGI, width: "100%" }}
        />
      )}
    </div>
  );
}
