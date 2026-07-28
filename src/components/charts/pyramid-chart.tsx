"use client";

import { useEffect, useMemo, useState } from "react";
import { EChart, hslUntukECharts, readChartColorVar, type EChartOption } from "./echart";
import type { UsiaGenderJumlah } from "@/core/use-cases/dashboard/RingkasanStatistikSDM";

const TINGGI = 220;

/**
 * Population pyramid: LK kiri, PR kanan, label kelompok usia di celah tengah.
 * Dua canvas ECharts terpisah + kolom label HTML di tengah — deterministik di
 * semua lebar (pendekatan satu-canvas dua-grid membuat label axis menempel ke
 * grid dan tertabrak bar). Kedua sisi berbagi `max` yang sama supaya skala
 * batang sebanding. Nilai ditulis di ujung batang (direct labeling), sumbu
 * angka disembunyikan.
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

  const max = Math.max(1, ...data.map((d) => Math.max(d.lk, d.pr)));
  const ringkasan = `Piramida usia menurut jenis kelamin: ${data
    .map((item) => `${item.kelompok}, laki-laki ${item.lk}, perempuan ${item.pr}`)
    .join("; ")}.`;

  const buatOption = (sisi: "lk" | "pr"): EChartOption => ({
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "shadow" },
      formatter: (params) => {
        const items = Array.isArray(params) ? params : [params];
        const label = items[0]?.name ?? "";
        return `${label}<br/>${items[0]?.seriesName}: ${items[0]?.value}`;
      },
    },
    grid:
      sisi === "lk"
        ? { left: 30, right: 0, top: 4, bottom: 4 }
        : { left: 0, right: 30, top: 4, bottom: 4 },
    xAxis: { type: "value", min: 0, max, inverse: sisi === "lk", show: false },
    yAxis: {
      type: "category",
      data: data.map((d) => d.kelompok),
      axisLabel: { show: false },
      axisTick: { show: false },
      axisLine: { show: false },
    },
    series: [
      {
        name: sisi === "lk" ? "Laki-laki" : "Perempuan",
        type: "bar",
        data: data.map((d) => d[sisi]),
        itemStyle: {
          color: sisi === "lk" ? colors!.lk : colors!.pr,
          borderRadius: sisi === "lk" ? [4, 0, 0, 4] : [0, 4, 4, 0],
        },
        barMaxWidth: 22,
        label: {
          show: true,
          position: sisi === "lk" ? "left" : "right",
          fontSize: 11,
        },
      },
    ],
  });

  const optionLk = useMemo(() => (colors ? buatOption("lk") : null), [data, colors]); // eslint-disable-line react-hooks/exhaustive-deps
  const optionPr = useMemo(() => (colors ? buatOption("pr") : null), [data, colors]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!optionLk || !optionPr) return <div style={{ height: TINGGI + 24 }} />;

  return (
    <div>
      <div className="mb-1 flex justify-between px-1 text-[11px] font-medium text-content-tertiary">
        <span className="flex items-center gap-1.5">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: "hsl(var(--chart-1))" }}
          />
          Laki-laki
        </span>
        <span className="flex items-center gap-1.5">
          Perempuan
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: "hsl(var(--chart-2))" }}
          />
        </span>
      </div>
      <div className="flex items-stretch" role="img" aria-label={ringkasan}>
        <EChart
          option={optionLk}
          className="min-w-0 flex-1"
          style={{ height: TINGGI }}
        />
        {/* Kolom label tengah: flex-col-reverse meniru urutan kategori ECharts
            (indeks 0 di bawah); tiap label flex-1 center = tengah band bar. */}
        <div
          className="flex w-24 shrink-0 flex-col-reverse"
          style={{ height: TINGGI, paddingTop: 4, paddingBottom: 4 }}
        >
          {data.map((d) => (
            <span
              key={d.kelompok}
              className="flex flex-1 items-center justify-center whitespace-nowrap text-[11px] text-content-secondary"
            >
              {d.kelompok}
            </span>
          ))}
        </div>
        <EChart option={optionPr} className="min-w-0 flex-1" style={{ height: TINGGI }} />
      </div>
    </div>
  );
}
