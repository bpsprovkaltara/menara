"use client";

import { useEffect, useMemo, useState } from "react";
import {
  EChart,
  hslUntukECharts,
  readChartColorVar,
  type EChartOption,
} from "@/presentation/components/charts/echart";
import { NAMA_BULAN } from "@/shared/utils/pak";

/** Vertical bar jumlah pegawai per bulan proyeksi kenaikan pangkat (1–12). */
export function DistribusiBulanChart({
  counts,
  tahun,
}: {
  counts: number[];
  tahun: number;
}) {
  const [color, setColor] = useState<string | null>(null);

  useEffect(() => {
    // getComputedStyle butuh DOM (SSR-guard) — lihat golongan-stacked-chart.tsx
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setColor(readChartColorVar("--chart-1"));
  }, []);

  const option = useMemo<EChartOption | null>(() => {
    if (!color) return null;

    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        formatter: (params) => {
          const items = Array.isArray(params) ? params : [params];
          return items
            .map((p) => `${p.name} ${tahun}: ${p.value} pegawai`)
            .join("<br/>");
        },
      },
      grid: { left: 28, right: 8, top: 8, bottom: 24 },
      xAxis: {
        type: "category",
        data: NAMA_BULAN.slice(1).map((b) => b.slice(0, 3)),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: "hsl(var(--border-default))" } },
      },
      yAxis: { type: "value", show: false },
      series: [
        {
          type: "bar",
          barMaxWidth: 32,
          data: counts,
          itemStyle: { color: hslUntukECharts(color) },
        },
      ],
    };
  }, [counts, color, tahun]);

  if (!option) return <div style={{ height: 220 }} />;

  return <EChart option={option} style={{ height: 220, width: "100%" }} />;
}
