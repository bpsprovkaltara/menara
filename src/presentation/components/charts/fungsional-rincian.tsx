"use client";

import { useMemo } from "react";
import {
  JENJANG_KEYWORDS,
  RUMPUN_JABATAN_FUNGSIONAL_BPS,
  normalisasiRumpun,
} from "@/shared/utils/jabatan";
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
export function FungsionalRincian({
  data,
  skalaMax,
}: {
  data: RumpunJenjangJumlah[];
  /** Skala bar terpanjang (total group terbesar lintas fungsional + non-fungsional).
   *  Kosong → fallback ke max internal; diisi parent supaya bar comparable. */
  skalaMax?: number;
}) {
  const { groups, jenjangHadir, max } = useMemo(() => {
    const byRumpun = new Map<string, Map<string, number>>();
    for (const d of data) {
      const rumpun = normalisasiRumpun(d.rumpun);
      const perJenjang = byRumpun.get(rumpun) ?? new Map<string, number>();
      perJenjang.set(d.jenjang, (perJenjang.get(d.jenjang) ?? 0) + d.jumlah);
      byRumpun.set(rumpun, perJenjang);
    }

    const jenjangHadir = JENJANG_KEYWORDS.filter((j) =>
      data.some((d) => d.jenjang === j)
    ).concat([...new Set(data.map((d) => d.jenjang))].filter((j) => !JENJANG_KEYWORDS.includes(j)));

    // Canonical BPS JF selalu tampil (meski 0 pegawai) + append rumpun data
    // tak terdaftar, supaya tidak ada JF yang hilang dari daftar.
    const canonicalSet = new Set<string>(RUMPUN_JABATAN_FUNGSIONAL_BPS);
    const orderedRumpun = [
      ...RUMPUN_JABATAN_FUNGSIONAL_BPS,
      ...[...byRumpun.keys()].filter((r) => !canonicalSet.has(r)).sort(),
    ];

    const groups = orderedRumpun.map((rumpun) => {
      const perJenjang = byRumpun.get(rumpun);
      const total = perJenjang ? [...perJenjang.values()].reduce((a, b) => a + b, 0) : 0;
      const rows = jenjangHadir
        .filter((j) => perJenjang?.has(j))
        .map((jenjang) => ({ jenjang, jumlah: perJenjang!.get(jenjang)! }));
      return { rumpun, total, rows };
    });

    const max = Math.max(1, ...groups.map((g) => g.total));

    return { groups, jenjangHadir, max };
  }, [data]);

  const skala = skalaMax ?? max;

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
      <div className="space-y-2.5">
        {groups.map((g) => {
          const fillPct = (g.total / skala) * 100;
          return (
            <div key={g.rumpun}>
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <p className="truncate text-xs font-semibold text-content-secondary">
                  {g.rumpun}
                </p>
                <span className="shrink-0 font-mono text-[11px] tabular-nums text-content-tertiary">
                  {g.total}
                </span>
              </div>
              <div
                className="h-5 w-full overflow-hidden rounded bg-surface-sunken"
                role="img"
                aria-label={`${g.rumpun}: ${g.total} pegawai${
                  g.rows.length ? `, ${g.rows.map((r) => `${r.jenjang} ${r.jumlah}`).join(", ")}` : ""
                }`}
              >
                <div
                  className="flex h-full transition-[width] duration-500 ease-out motion-reduce:transition-none"
                  style={{ width: `${fillPct}%` }}
                >
                  {g.rows.map((r) => {
                    const share = r.jumlah / Math.max(1, g.total);
                    return (
                      <div
                        key={r.jenjang}
                        className="h-full"
                        style={{ flexGrow: r.jumlah, backgroundColor: colorFor(r.jenjang) }}
                      >
                        {share >= 0.15 && (
                          <span className="flex h-full items-center justify-center text-[10px] font-semibold text-white/95">
                            {r.jumlah}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
