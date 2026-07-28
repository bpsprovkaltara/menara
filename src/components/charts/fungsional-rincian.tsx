"use client";

import { useMemo } from "react";
import { JENJANG_KEYWORDS } from "@/shared/utils/jabatan";
import type { RumpunJenjangJumlah } from "@/core/use-cases/dashboard/RingkasanStatistikSDM";

/** Warna per jenjang (bukan indeks) — Terampil beda dari Ahli Muda (chart-2). */
const JENJANG_COLOR: Record<string, string> = {
  "Ahli Pertama": "hsl(var(--chart-1))",
  "Ahli Muda": "hsl(var(--chart-2))",
  "Ahli Madya": "hsl(var(--chart-3))",
  "Ahli Utama": "hsl(var(--chart-4))",
  Penyelia: "hsl(var(--chart-5))",
  Mahir: "hsl(211 40% 45%)",
  Terampil: "hsl(340 58% 52%)",
  Pemula: "hsl(173 40% 55%)",
};

const FALLBACK_COLOR_VARS = ["--chart-1", "--chart-2", "--chart-3", "--chart-4", "--chart-5"];

/**
 * Rincian jabatan fungsional sebagai list vertikal (bukan treemap) — rumpun
 * (Statistisi, Pranata Komputer, dst.) jadi heading, jenjang di bawahnya
 * sebagai bar horizontal. Tumbuh ke bawah, bukan melebar, supaya label tak
 * terhimpit; warna jenjang konsisten lintas rumpun via legend manual di atas.
 */
export function FungsionalRincian({ data }: { data: RumpunJenjangJumlah[] }) {
  const { groups, jenjangHadir, max } = useMemo(() => {
    const byRumpun = new Map<string, Map<string, number>>();
    for (const d of data) {
      const perJenjang = byRumpun.get(d.rumpun) ?? new Map<string, number>();
      perJenjang.set(d.jenjang, (perJenjang.get(d.jenjang) ?? 0) + d.jumlah);
      byRumpun.set(d.rumpun, perJenjang);
    }

    const jenjangHadir = JENJANG_KEYWORDS.filter((j) =>
      data.some((d) => d.jenjang === j)
    ).concat([...new Set(data.map((d) => d.jenjang))].filter((j) => !JENJANG_KEYWORDS.includes(j)));

    const groups = [...byRumpun.entries()]
      .map(([rumpun, perJenjang]) => ({
        rumpun,
        total: [...perJenjang.values()].reduce((a, b) => a + b, 0),
        rows: jenjangHadir
          .filter((j) => perJenjang.has(j))
          .map((jenjang) => ({ jenjang, jumlah: perJenjang.get(jenjang)! })),
      }))
      .sort((a, b) => b.total - a.total);

    const max = Math.max(1, ...data.map((d) => d.jumlah));

    return { groups, jenjangHadir, max };
  }, [data]);

  const colorFor = (jenjang: string) => {
    if (JENJANG_COLOR[jenjang]) return JENJANG_COLOR[jenjang];
    const i = jenjangHadir.indexOf(jenjang);
    return `hsl(var(${FALLBACK_COLOR_VARS[i % FALLBACK_COLOR_VARS.length]}))`;
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-x-3 gap-y-1 px-1 text-[11px] font-medium text-content-tertiary">
        {jenjangHadir.map((jenjang) => (
          <span key={jenjang} className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: colorFor(jenjang) }} />
            {jenjang}
          </span>
        ))}
      </div>
      <div className="space-y-3">
        {groups.map((g) => (
          <div key={g.rumpun}>
            <p className="mb-1 text-xs font-semibold text-content-secondary">{g.rumpun}</p>
            <div className="space-y-1">
              {g.rows.map((r) => (
                <div key={r.jenjang} className="flex items-center gap-2">
                  <span className="w-24 shrink-0 truncate text-[11px] text-content-tertiary">
                    {r.jenjang}
                  </span>
                  <div className="h-4 flex-1 rounded bg-surface-sunken">
                    <div
                      className="h-full rounded transition-[width] duration-500 ease-out motion-reduce:transition-none"
                      style={{
                        width: `${Math.max((r.jumlah / max) * 100, 4)}%`,
                        backgroundColor: colorFor(r.jenjang),
                      }}
                    />
                  </div>
                  <span className="w-6 shrink-0 text-right text-[11px] font-semibold tabular-nums text-content-primary">
                    {r.jumlah}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
