"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";
import * as echarts from "echarts/core";
import { BarChart, LineChart, PieChart, TreeChart } from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  MarkLineComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import type { ComposeOption } from "echarts/core";
import type {
  BarSeriesOption,
  LineSeriesOption,
  PieSeriesOption,
  TreeSeriesOption,
} from "echarts/charts";
import type { GridComponentOption, TooltipComponentOption } from "echarts/components";

// Modul minimal saja (bukan echarts/all) — bar + line + pie + tree + markline +
// grid + tooltip + canvas, jauh di bawah bundle penuh.
echarts.use([
  BarChart,
  LineChart,
  PieChart,
  TreeChart,
  GridComponent,
  TooltipComponent,
  MarkLineComponent,
  CanvasRenderer,
]);

export type EChartOption = ComposeOption<
  | BarSeriesOption
  | LineSeriesOption
  | PieSeriesOption
  | TreeSeriesOption
  | GridComponentOption
  | TooltipComponentOption
>;

/** Baca token warna CSS (mis. "--chart-1") saat mount → triplet HSL mentah ("H S% L%"). */
export function readChartColorVar(cssVar: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(cssVar).trim();
}

/**
 * Triplet token ("211 58% 24%") → string warna yang dimengerti zrender.
 * Parser warna zrender/ECharts HANYA menerima sintaks koma
 * (`hsl(211,58%,24%)` / `hsla(...)`), sintaks spasi CSS modern menghasilkan
 * `undefined` dan warna jatuh ke palet default.
 */
export function hslUntukECharts(triplet: string, alpha = 1): string {
  const koma = triplet.split(/\s+/).join(",");
  return alpha >= 1 ? `hsl(${koma})` : `hsla(${koma},${alpha})`;
}

/**
 * Wrapper ECharts minimal (bukan echarts-for-react) — init sekali di
 * useEffect, setOption saat `option` berubah (notMerge=false supaya ECharts
 * menganimasikan transisi data, mis. ganti satker), resize via
 * ResizeObserver, dispose saat unmount. SSR-guard implisit: ECharts hanya
 * disentuh di dalam useEffect (client-only).
 */
export function EChart({
  option,
  className,
  style,
  ariaLabel,
  reducedMotion,
  onNodeClick,
}: {
  option: EChartOption;
  className?: string;
  style?: React.CSSProperties;
  ariaLabel?: string;
  reducedMotion?: boolean;
  onNodeClick?: (nodeId: string) => void;
}) {
  const elRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const onNodeClickRef = useRef(onNodeClick);
  const systemReducedMotion = useReducedMotion();
  const shouldReduceMotion = reducedMotion ?? Boolean(systemReducedMotion);

  useEffect(() => {
    onNodeClickRef.current = onNodeClick;
  }, [onNodeClick]);

  useEffect(() => {
    if (!elRef.current) return;
    const chart = echarts.init(elRef.current);
    chartRef.current = chart;

    chart.on("click", (params) => {
      const nodeId = (params.data as { id?: string } | undefined)?.id;
      if (nodeId) onNodeClickRef.current?.(nodeId);
    });

    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(elRef.current);

    return () => {
      observer.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    chartRef.current?.setOption(
      shouldReduceMotion ? { ...option, animation: false } : option,
      false
    );
  }, [option, shouldReduceMotion]);

  return (
    <div
      ref={elRef}
      className={className}
      style={style}
      role={ariaLabel ? "img" : undefined}
      aria-label={ariaLabel}
    />
  );
}
