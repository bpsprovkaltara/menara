"use client";

import { useEffect, useMemo, useState } from "react";
import { EChart, hslUntukECharts, readChartColorVar, type EChartOption } from "./echart";
import type { UsiaGenderJumlah } from "@/core/use-cases/dashboard/RingkasanStatistikSDM";

/**
 * Population pyramid: LK kiri, PR kanan, label kelompok usia di celah
 * tengah. Dua grid berdampingan berbagi kategori yAxis — yAxis grid kiri
 * disembunyikan total, yAxis grid kanan (position: "left") menampilkan label
 * kategori sehingga jatuh persis di celah tengah antar grid. xAxis kiri
 * pakai `inverse: true` (bukan nilai negatif) supaya bar tumbuh dari tengah
 * ke kiri TANPA perlu formatter Math.abs — angka data tetap positif apa
 * adanya.
 */
export function PyramidChart({ data }: { data: UsiaGenderJumlah[] }) {
  const [colors, setColors] = useState<{ lk: string; pr: string } | null>(null);

  useEffect(() => {
    // getComputedStyle butuh DOM (SSR-guard) — tak bisa dibaca di lazy state
    // initializer tanpa hydration mismatch, jadi setState di effect memang perlu.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setColors({
      lk: hslUntukECharts(readChartColorVar("--chart-1")),
      pr: hslUntukECharts(readChartColorVar("--chart-2")),
    });
  }, []);

  const option = useMemo<EChartOption | null>(() => {
    if (!colors) return null;

    const kelompok = data.map((d) => d.kelompok);
    const max = Math.max(1, ...data.map((d) => Math.max(d.lk, d.pr)));

    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        formatter: (params) => {
          const items = Array.isArray(params) ? params : [params];
          const label = items[0]?.name ?? "";
          const lines = items.map((p) => `${p.seriesName}: ${p.value}`);
          return [label, ...lines].join("<br/>");
        },
      },
      grid: [
        { left: 8, width: "38%", top: 8, bottom: 8 },
        { right: 8, width: "38%", top: 8, bottom: 8 },
      ],
      xAxis: [
        { type: "value", gridIndex: 0, inverse: true, min: 0, max, splitLine: { show: false } },
        { type: "value", gridIndex: 1, min: 0, max, splitLine: { show: false } },
      ],
      yAxis: [
        {
          type: "category",
          gridIndex: 0,
          data: kelompok,
          position: "right",
          axisLabel: { show: false },
          axisTick: { show: false },
          axisLine: { show: false },
        },
        {
          type: "category",
          gridIndex: 1,
          data: kelompok,
          position: "left",
          axisLabel: { show: true, fontSize: 11, align: "center" },
          axisTick: { show: false },
          axisLine: { show: false },
        },
      ],
      series: [
        {
          name: "LK",
          type: "bar",
          xAxisIndex: 0,
          yAxisIndex: 0,
          data: data.map((d) => d.lk),
          itemStyle: { color: colors.lk },
          barMaxWidth: 22,
        },
        {
          name: "PR",
          type: "bar",
          xAxisIndex: 1,
          yAxisIndex: 1,
          data: data.map((d) => d.pr),
          itemStyle: { color: colors.pr },
          barMaxWidth: 22,
        },
      ],
    };
  }, [data, colors]);

  if (!option) return <div style={{ height: 220 }} />;

  return (
    <div>
      <div className="mb-1 flex justify-between px-1 text-[11px] font-medium text-content-tertiary">
        <span>LK</span>
        <span>PR</span>
      </div>
      <EChart option={option} style={{ height: 220, width: "100%" }} />
    </div>
  );
}
