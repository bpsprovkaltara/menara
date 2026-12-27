"use client";

import { useEffect, useState } from "react";
import { bacaChartTokens, type ChartTokens } from "./chart-theme";

/** Token tema grafik setelah mount; `null` saat SSR dan render pertama. */
export function useChartTokens(): ChartTokens | null {
  const [tokens, setTokens] = useState<ChartTokens | null>(null);
  useEffect(() => {
    // getComputedStyle butuh DOM (SSR-guard) — lihat golongan-stacked-chart.tsx
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTokens(bacaChartTokens());
  }, []);
  return tokens;
}
