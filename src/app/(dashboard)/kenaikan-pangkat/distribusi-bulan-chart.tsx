"use client";

import { useMemo } from "react";
import { EChart } from "@/presentation/components/charts/echart";
import { useChartTokens } from "@/presentation/components/charts/use-chart-tokens";
import { buildDistribusiBulanOption, ringkasDistribusiBulan } from "./distribusi-bulan-option";

const TINGGI = 240;

/** Vertical bar jumlah pegawai per bulan proyeksi kenaikan pangkat (1–12). */
export function DistribusiBulanChart({
  counts,
  tahun,
}: {
  counts: number[];
  tahun: number;
}) {
  const tokens = useChartTokens();
  const option = useMemo(
    () => (tokens ? buildDistribusiBulanOption(counts, tahun, tokens) : null),
    [counts, tahun, tokens],
  );

  if (!option) return <div style={{ height: TINGGI }} aria-hidden />;

  return (
    <EChart
      option={option}
      ariaLabel={`Distribusi bulan kenaikan pangkat. ${ringkasDistribusiBulan(counts, tahun)}`}
      style={{ height: TINGGI, width: "100%" }}
    />
  );
}
