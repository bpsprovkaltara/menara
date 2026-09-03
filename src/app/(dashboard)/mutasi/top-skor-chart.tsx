"use client";

import { useEffect, useMemo, useState } from "react";
import {
  EChart,
  hslUntukECharts,
  readChartColorVar,
  type EChartOption,
} from "@/presentation/components/charts/echart";
import type { RankingBaris } from "@/core/use-cases/kelayakan/RankingKelayakan";

/**
 * Horizontal bar top-10 skor kelayakan — rank 1 di atas (yAxis inverse).
 * Podium (rank ≤ 3) diberi warna amber, sisanya navy. Garis putus-putus
 * menandai rata-rata skor seluruh pegawai dinilai pada periode ini.
 */
export function TopSkorChart({
  baris,
  rataRata,
}: {
  baris: RankingBaris[];
  rataRata: number;
}) {
  const [colors, setColors] = useState<{
    navy: string;
    amber: string;
    garis: string;
  } | null>(null);

  useEffect(() => {
    // getComputedStyle butuh DOM (SSR-guard) — lihat golongan-stacked-chart.tsx
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setColors({
      navy: readChartColorVar("--chart-1"),
      amber: readChartColorVar("--chart-2"),
      garis: readChartColorVar("--chart-4"),
    });
  }, []);

  const top10 = useMemo(() => baris.filter((b) => b.rank <= 10), [baris]);

  const option = useMemo<EChartOption | null>(() => {
    if (!colors) return null;

    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        formatter: (params) => {
          const items = Array.isArray(params) ? params : [params];
          return items.map((p) => `${p.name}: ${p.value}`).join("<br/>");
        },
      },
      grid: { left: 140, right: 24, top: 8, bottom: 24 },
      xAxis: {
        type: "value",
        axisLine: { lineStyle: { color: "hsl(var(--border-default))" } },
      },
      yAxis: {
        type: "category",
        inverse: true,
        data: top10.map((b) => `#${b.rank} ${b.namaLengkap}`),
        axisTick: { show: false },
      },
      series: [
        {
          type: "bar",
          barMaxWidth: 20,
          data: top10.map((b) => ({
            value: b.totalPoin,
            itemStyle: {
              color: hslUntukECharts(b.rank <= 3 ? colors.amber : colors.navy),
            },
          })),
          markLine: {
            symbol: "none",
            silent: true,
            lineStyle: { type: "dashed", color: hslUntukECharts(colors.garis) },
            label: { formatter: "Rata-rata" },
            data: [{ xAxis: rataRata }],
          },
        },
      ],
    };
  }, [top10, colors, rataRata]);

  if (!option) return <div style={{ height: 320 }} />;

  return <EChart option={option} style={{ height: Math.max(220, top10.length * 32 + 40), width: "100%" }} />;
}
