"use client";

import { useEffect, useMemo, useState } from "react";
import {
  EChart,
  hslUntukECharts,
  readChartColorVar,
  type EChartOption,
} from "@/components/charts/echart";
import { fmtSelisih } from "@/shared/utils/selisih";

/**
 * Diverging horizontal bar: top satker dengan |selisih riil| terbesar (server
 * sudah pre-sort/slice tahun terpilih). Kekurangan (positif) → coral,
 * kelebihan (negatif) → teal — legend manual di atas chart, senada dengan
 * `SelisihBadge` di tabel.
 */
export function SelisihSatkerChart({
  data,
}: {
  data: { satkerNama: string; selisihRiil: number }[];
}) {
  const [colors, setColors] = useState<{ coral: string; teal: string } | null>(
    null
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setColors({
      coral: readChartColorVar("--chart-4"),
      teal: readChartColorVar("--chart-3"),
    });
  }, []);

  const option = useMemo<EChartOption | null>(() => {
    if (!colors) return null;

    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        formatter: (params) => {
          const items = Array.isArray(params) ? params : [params];
          return items
            .map((p) => `${p.name}: ${fmtSelisih(Number(p.value))}`)
            .join("<br/>");
        },
      },
      grid: { left: 100, right: 44, top: 8, bottom: 24 },
      xAxis: {
        type: "value",
        axisLine: { lineStyle: { color: "hsl(var(--border-default))" } },
      },
      yAxis: {
        type: "category",
        inverse: true,
        data: data.map((d) => d.satkerNama),
        axisTick: { show: false },
        axisLabel: { width: 88, overflow: "truncate" },
      },
      series: [
        {
          type: "bar",
          barMaxWidth: 20,
          data: data.map((d) => ({
            value: d.selisihRiil,
            itemStyle: {
              color: hslUntukECharts(d.selisihRiil >= 0 ? colors.coral : colors.teal),
            },
            label: {
              show: true,
              position: d.selisihRiil >= 0 ? ("right" as const) : ("left" as const),
              formatter: () => fmtSelisih(d.selisihRiil),
            },
          })),
        },
      ],
    };
  }, [data, colors]);

  if (!option) return <div style={{ height: Math.max(220, data.length * 30 + 40) }} />;

  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-x-3 gap-y-1 px-1 text-[11px] font-medium text-content-tertiary">
        <span className="flex items-center gap-1.5">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: "hsl(var(--chart-4))" }}
          />
          Kekurangan
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: "hsl(var(--chart-3))" }}
          />
          Kelebihan
        </span>
      </div>
      <EChart
        option={option}
        ariaLabel="Diagram batang selisih pegawai per satuan kerja, kekurangan ke kanan dan kelebihan ke kiri"
        style={{ height: Math.max(220, data.length * 30 + 40), width: "100%" }}
      />
    </div>
  );
}

/**
 * Bar kebutuhan (alpha 0.35) + line existing aktual (headcount terpetakan
 * pada snapshot 31 Des tiap tahun — bukan "pegawai tersedia saat ini").
 * merender SectionCard ini bila `tahunTersedia.length > 1`.
 */
export function KebutuhanTrenChart({
  data,
}: {
  data: { tahun: number; kebutuhan: number; existingAktual: number }[];
}) {
  const [colors, setColors] = useState<{ navy: string; amber: string } | null>(
    null
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setColors({
      navy: readChartColorVar("--chart-1"),
      amber: readChartColorVar("--chart-2"),
    });
  }, []);

  const option = useMemo<EChartOption | null>(() => {
    if (!colors) return null;

    return {
      tooltip: { trigger: "axis" },
      grid: { left: 28, right: 8, top: 8, bottom: 24 },
      xAxis: {
        type: "category",
        data: data.map((d) => String(d.tahun)),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: "hsl(var(--border-default))" } },
      },
      yAxis: { type: "value", show: false },
      series: [
        {
          name: "Kebutuhan",
          type: "bar",
          barMaxWidth: 48,
          data: data.map((d) => d.kebutuhan),
          itemStyle: { color: hslUntukECharts(colors.navy, 0.35) },
        },
        {
          name: "Existing Aktual (31 Des)",
          type: "line",
          data: data.map((d) => d.existingAktual),
          itemStyle: { color: hslUntukECharts(colors.amber) },
          lineStyle: { color: hslUntukECharts(colors.amber), width: 2 },
        },
      ],
    };
  }, [data, colors]);

  if (!option) return <div style={{ height: 220 }} />;

  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-x-3 gap-y-1 px-1 text-[11px] font-medium text-content-tertiary">
        <span className="flex items-center gap-1.5">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: "hsl(var(--chart-1))" }}
          />
          Kebutuhan
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: "hsl(var(--chart-2))" }}
          />
          Existing Aktual (31 Des)
        </span>
      </div>
      <EChart
        option={option}
        ariaLabel="Diagram kebutuhan pegawai per tahun dibanding existing aktual pada 31 Desember"
        style={{ height: 220, width: "100%" }}
      />
    </div>
  );
}
