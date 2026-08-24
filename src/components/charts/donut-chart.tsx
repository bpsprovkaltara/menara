"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { EChart, hslUntukECharts, readChartColorVar, type EChartOption } from "./echart";

export interface DonutSegment {
  kode: string;
  jumlah: number;
  /** CSS custom property, mis. "--warm-accent". */
  colorVar: string;
}

/**
 * Bangun option ECharts pie/donut dari segmen + warna yang sudah di-resolve
 * (bukan `colorVar` mentah — parser warna canvas/zrender tidak bisa membaca
 * `var()`). Murni/testable tanpa DOM: `total <= 0` (satker tanpa data)
 * direpresentasikan sebagai satu slice `trackColor` mengisi penuh ring,
 * menggantikan trik `Math.max(1, total)` di versi SVG lama.
 */
export function buildDonutPieOption(
  segments: DonutSegment[],
  resolvedColors: Record<string, string>,
  size: number,
  strokeWidth: number,
  trackColor: string,
): EChartOption {
  const total = segments.reduce((s, x) => s + x.jumlah, 0);
  const outerRadius = size / 2;
  const innerRadius = Math.max(0, outerRadius - strokeWidth);

  const data =
    total > 0
      ? segments.map((seg) => ({
          name: seg.kode,
          value: seg.jumlah,
          itemStyle: { color: resolvedColors[seg.colorVar] ?? trackColor },
        }))
      : [{ name: "kosong", value: 1, itemStyle: { color: trackColor } }];

  return {
    animation: true,
    series: [
      {
        type: "pie",
        radius: [innerRadius, outerRadius],
        center: ["50%", "50%"],
        silent: true,
        avoidLabelOverlap: false,
        label: { show: false },
        labelLine: { show: false },
        emphasis: { scale: false },
        itemStyle: { borderWidth: 0 },
        data,
      },
    ],
  };
}

/**
 * Donut berbasis ECharts PieChart — dua atau lebih segmen, warna dari token
 * `hsl(var(--warna))`. Sebelumnya SVG murni bertumpuk `stroke-dasharray`;
 * diganti ke ECharts karena render canvas satu-pass tidak punya artefak seam
 * anti-aliasing yang muncul di batas antar `<circle>` independen (paling
 * kentara pada rasio segmen yang timpang, mis. satker kecil).
 */
export function DonutChart({
  segments,
  size = 132,
  strokeWidth = 18,
  center,
  trackColor = "rgba(148,148,148,0.16)",
}: {
  segments: DonutSegment[];
  size?: number;
  strokeWidth?: number;
  center?: ReactNode;
  /** Warna ring latar (literal, zrender-safe — bukan `hsl(var(...))`). */
  trackColor?: string;
}) {
  const colorVarKey = segments.map((s) => s.colorVar).join("|");
  const [resolvedColors, setResolvedColors] = useState<Record<string, string> | null>(null);

  useEffect(() => {
    const vars = colorVarKey.split("|").filter(Boolean);
    // getComputedStyle butuh DOM (SSR-guard) — tak bisa dibaca di lazy state
    // initializer tanpa hydration mismatch, jadi setState di effect memang perlu.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setResolvedColors(
      Object.fromEntries(vars.map((v) => [v, hslUntukECharts(readChartColorVar(v))])),
    );
  }, [colorVarKey]);

  // Key stabil dari nilai (bukan referensi `segments`, yang selalu berupa
  // literal array baru dari pemanggil) — supaya option TIDAK dibangun ulang
  // tiap re-render yang dipicu `useCountUp` (±30 tick selama 500ms transisi
  // ganti satker) padahal jumlah/warna aktual tidak berubah.
  const dataKey = segments.map((s) => `${s.kode}:${s.jumlah}`).join("|");

  const option = useMemo<EChartOption | null>(() => {
    if (!resolvedColors) return null;
    return buildDonutPieOption(segments, resolvedColors, size, strokeWidth, trackColor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataKey, colorVarKey, resolvedColors, size, strokeWidth, trackColor]);

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      {option && <EChart option={option} style={{ width: size, height: size }} />}
      {center && (
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {center}
        </div>
      )}
    </div>
  );
}
