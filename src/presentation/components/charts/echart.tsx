"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";
import * as echarts from "echarts/core";
import { BarChart, LineChart, PieChart, ScatterChart } from "echarts/charts";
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
  ScatterSeriesOption,
} from "echarts/charts";
import type { GridComponentOption, TooltipComponentOption } from "echarts/components";

// Modul minimal saja (bukan echarts/all) — bar + line + pie + scatter + markline +
// grid + tooltip + canvas, jauh di bawah bundle penuh.
echarts.use([
  BarChart,
  LineChart,
  PieChart,
  ScatterChart,
  GridComponent,
  TooltipComponent,
  MarkLineComponent,
  CanvasRenderer,
]);

export type EChartOption = ComposeOption<
  | BarSeriesOption
  | LineSeriesOption
  | PieSeriesOption
  | ScatterSeriesOption
  | GridComponentOption
  | TooltipComponentOption
>;

// Dipindah ke modul murni supaya builder option bisa diuji tanpa ECharts.
export { hslUntukECharts, readChartColorVar } from "./chart-color";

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
}: {
  option: EChartOption;
  className?: string;
  style?: React.CSSProperties;
  ariaLabel?: string;
  reducedMotion?: boolean;
}) {
  const elRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const systemReducedMotion = useReducedMotion();
  const shouldReduceMotion = reducedMotion ?? Boolean(systemReducedMotion);

  useEffect(() => {
    if (!elRef.current) return;
    const chart = echarts.init(elRef.current);
    chartRef.current = chart;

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
