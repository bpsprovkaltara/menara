"use client";

import { useMemo } from "react";
import { EChart } from "@/presentation/components/charts/echart";
import { useChartTokens } from "@/presentation/components/charts/use-chart-tokens";
import { buildDistribusiBulanOption, ringkasDistribusiBulan } from "./distribusi-bulan-option";

const TINGGI = 240;

/**
 * Kolom pegawai per bulan proyeksi kenaikan pangkat (1–12) dengan garis
 * kumulatif. Legenda HTML di atas grafik: dua seri, jadi identitas tidak
 * bergantung pada warna saja.
 */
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

  return (
    <div>
      <ul className="mb-2 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs text-content-secondary [&>li]:m-0">
        <li className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-chart-1" aria-hidden />
          Naik per bulan
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded-full bg-chart-2" aria-hidden />
          Kumulatif
        </li>
      </ul>
      <div data-grafik style={{ height: TINGGI }}>
        {option && (
          <EChart
            option={option}
            ariaLabel={`Distribusi bulan kenaikan pangkat. ${ringkasDistribusiBulan(counts, tahun)}`}
            style={{ height: TINGGI, width: "100%" }}
          />
        )}
      </div>
    </div>
  );
}
