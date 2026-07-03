"use client";

import { useEffect, useMemo, useState } from "react";
import { EChart, hslUntukECharts, readChartColorVar, type EChartOption } from "./echart";
import type { RumpunJenjangJumlah } from "@/core/use-cases/dashboard/RingkasanStatistikSDM";

const RUMPUN_COLOR_VARS = ["--chart-1", "--chart-2", "--chart-3", "--chart-4", "--chart-5"];

/**
 * Teks putih tak terbaca di tile terang (amber L50, coral L61, atau tile
 * jenjang yang menipis karena opacity di atas kartu putih). Perkirakan
 * lightness efektif setelah blend ke putih, lalu pilih teks gelap/putih.
 */
function teksKontras(triplet: string, alpha = 1): string {
  const l = parseFloat(triplet.split(/\s+/)[2] ?? "50");
  const efektif = l * alpha + 100 * (1 - alpha);
  return efektif >= 50 ? "hsl(210,50%,10%)" : "#fff";
}

/**
 * Treemap rumpun → jenjang. Data flat dari server di-nest jadi hierarki di
 * sini. Rumpun diwarnai siklus 5 token --chart-1..5; tiap jenjang anak
 * memakai variasi opacity dari warna rumpunnya (bukan warna baru) supaya
 * hierarki tetap terbaca sebagai satu keluarga warna per rumpun.
 */
export function FungsionalTreemap({ data }: { data: RumpunJenjangJumlah[] }) {
  const [colors, setColors] = useState<string[] | null>(null);

  useEffect(() => {
    // getComputedStyle butuh DOM (SSR-guard) — tak bisa dibaca di lazy state
    // initializer tanpa hydration mismatch, jadi setState di effect memang perlu.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setColors(RUMPUN_COLOR_VARS.map(readChartColorVar));
  }, []);

  const option = useMemo<EChartOption | null>(() => {
    if (!colors) return null;

    const grouped = new Map<string, { name: string; value: number }[]>();
    for (const d of data) {
      const children = grouped.get(d.rumpun) ?? [];
      children.push({ name: d.jenjang, value: d.jumlah });
      grouped.set(d.rumpun, children);
    }

    const treeData = [...grouped].map(([rumpun, children], i) => {
      const base = colors[i % colors.length];
      return {
        name: rumpun,
        // Strip nama rumpun (area upperLabel) & celah antar anak dirender
        // dengan borderColor node induk — ikut warna rumpun, bukan putih.
        itemStyle: {
          color: hslUntukECharts(base),
          borderColor: hslUntukECharts(base),
        },
        upperLabel: { color: teksKontras(base) },
        children: children.map((c, j) => {
          const alpha = Math.max(0.4, 1 - j * 0.15);
          return {
            ...c,
            itemStyle: { color: hslUntukECharts(base, alpha) },
            label: { color: teksKontras(base, alpha) },
          };
        }),
      };
    });

    return {
      tooltip: {
        formatter: (params) => {
          const p = Array.isArray(params) ? params[0] : params;
          return `${p?.name ?? ""}: ${p?.value ?? 0}`;
        },
      },
      series: [
        {
          type: "treemap",
          data: treeData,
          // Isi penuh kontainer — default ECharts menyisakan ±20% whitespace
          // di sekeliling treemap.
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
          roam: false,
          nodeClick: false,
          breadcrumb: { show: false },
          // Guard label minim: node terlalu kecil tak menampilkan label sama
          // sekali (bukan teks terpotong tak terbaca).
          visibleMin: 24,
          itemStyle: { borderWidth: 1, gapWidth: 2 },
          upperLabel: {
            show: true,
            height: 24,
            fontSize: 12,
            fontWeight: 600,
            color: "#fff",
          },
          label: {
            show: true,
            fontSize: 11,
            color: "#fff",
            formatter: "{b}\n{c}",
          },
        },
      ],
    };
  }, [data, colors]);

  if (!option) return <div style={{ height: 280 }} />;

  return <EChart option={option} style={{ height: 280, width: "100%" }} />;
}
