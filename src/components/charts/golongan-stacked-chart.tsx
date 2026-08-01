"use client";

import { useEffect, useMemo, useState } from "react";
import { EChart, hslUntukECharts, readChartColorVar, type EChartOption } from "./echart";
import type { GolonganSubJumlah } from "@/core/use-cases/dashboard/RingkasanStatistikSDM";

const KELOMPOK_GOLONGAN = ["I", "II", "III", "IV"];
const SUB_COLOR_VARS = ["--chart-1", "--chart-2", "--chart-3", "--chart-4", "--chart-5"];

/**
 * Stacked bar golongan utama (I–IV) × sub-level (a–e). Legend manual di atas
 * (bukan ECharts LegendComponent) — pola sama seperti pyramid-chart.tsx,
 * warna sub-level konsisten lintas kelompok via siklus token --chart-1..5.
 */
export function GolonganStackedChart({ data }: { data: GolonganSubJumlah[] }) {
  const [colors, setColors] = useState<string[] | null>(null);

  useEffect(() => {
    // getComputedStyle butuh DOM (SSR-guard) — tak bisa dibaca di lazy state
    // initializer tanpa hydration mismatch, jadi setState di effect memang perlu.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setColors(SUB_COLOR_VARS.map(readChartColorVar));
  }, []);

  const subs = useMemo(() => [...new Set(data.map((d) => d.sub))].sort(), [data]);
  const ringkasan = useMemo(
    () =>
      `Komposisi golongan: ${KELOMPOK_GOLONGAN.map((utama) => {
        const jumlah = data
          .filter((item) => item.utama === utama)
          .reduce((total, item) => total + item.jumlah, 0);
        return `Golongan ${utama} ${jumlah} pegawai`;
      }).join(", ")}.`,
    [data]
  );

  const option = useMemo<EChartOption | null>(() => {
    if (!colors) return null;

    const byUtama = new Map<string, Map<string, number>>();
    for (const d of data) {
      const perSub = byUtama.get(d.utama) ?? new Map<string, number>();
      perSub.set(d.sub, d.jumlah);
      byUtama.set(d.utama, perSub);
    }

    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        formatter: (params) => {
          const items = Array.isArray(params) ? params : [params];
          return items
            .filter((p) => Number(p.value) > 0)
            .map((p) => `${p.name}${p.seriesName}: ${p.value}`)
            .join("<br/>");
        },
      },
      grid: { left: 28, right: 8, top: 8, bottom: 24 },
      xAxis: {
        type: "category",
        data: KELOMPOK_GOLONGAN.map((g) => `Gol. ${g}`),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: "hsl(var(--border-default))" } },
      },
      yAxis: { type: "value", show: false },
      series: subs.map((sub, i) => ({
        name: `/${sub}`,
        type: "bar",
        stack: "golongan",
        barMaxWidth: 48,
        data: KELOMPOK_GOLONGAN.map((utama) => byUtama.get(utama)?.get(sub) ?? 0),
        itemStyle: { color: hslUntukECharts(colors[i % colors.length]) },
      })),
    };
  }, [data, colors, subs]);

  if (!option) return <div style={{ height: 220 }} />;

  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-x-3 gap-y-1 px-1 text-[11px] font-medium text-content-tertiary">
        {subs.map((sub, i) => (
          <span key={sub} className="flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: `hsl(var(${SUB_COLOR_VARS[i % SUB_COLOR_VARS.length]}))` }}
            />
            /{sub}
          </span>
        ))}
      </div>
      <EChart
        option={option}
        ariaLabel={ringkasan}
        style={{ height: 220, width: "100%" }}
      />
    </div>
  );
}
