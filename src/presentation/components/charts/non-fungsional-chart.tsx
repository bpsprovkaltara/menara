"use client";

import { useMemo } from "react";
import { JENIS_JABATAN_LABELS } from "@/shared/constants";
import type { KategoriJumlah } from "@/core/use-cases/dashboard/RingkasanStatistikSDM";

const NON_FUNGSIONAL_ORDER = ["JPT", "ADMINISTRATOR", "PENGAWAS", "PELAKSANA"] as const;

/**
 * Palette slate terpisah dari token --chart-* fungsional, supaya dua blok
 * jabatan di kartu yang sama tidak saling menyerupai.
 */
const NON_FUNGSIONAL_COLORS: Record<(typeof NON_FUNGSIONAL_ORDER)[number], string> = {
  JPT: "hsl(222 35% 28%)",
  ADMINISTRATOR: "hsl(222 28% 42%)",
  PENGAWAS: "hsl(222 22% 55%)",
  PELAKSANA: "hsl(222 16% 68%)",
};

/** Label singkat di bar — "Jabatan Pimpinan Tinggi" terlalu panjang untuk kolom sempit. */
const SHORT_LABELS: Record<(typeof NON_FUNGSIONAL_ORDER)[number], string> = {
  JPT: "JPT",
  ADMINISTRATOR: "Administrator",
  PENGAWAS: "Pengawas",
  PELAKSANA: "Pelaksana",
};

/**
 * Jumlah per jenis jabatan non-fungsional (JPT → Pelaksana) sebagai bar
 * horizontal — pola visual selaras dengan FungsionalRincian, cocok untuk
 * bandingkan absolut di ≤4 kategori hierarki.
 */
export function NonFungsionalChart({
  data,
  skalaMax,
}: {
  data: KategoriJumlah[];
  /** Skala bar terpanjang lintas group (fungsional + non-fungsional); kosong → fallback internal. */
  skalaMax?: number;
}) {
  const { rows, total, max } = useMemo(() => {
    const byKode = new Map(data.map((d) => [d.kode, d.jumlah]));
    const rows = NON_FUNGSIONAL_ORDER.filter((kode) => (byKode.get(kode) ?? 0) > 0).map(
      (kode) => ({
        kode,
        jumlah: byKode.get(kode)!,
        color: NON_FUNGSIONAL_COLORS[kode],
        shortLabel: SHORT_LABELS[kode],
        fullLabel: JENIS_JABATAN_LABELS[kode],
      })
    );
    const total = rows.reduce((a, r) => a + r.jumlah, 0);
    const max = Math.max(1, total, ...rows.map((r) => r.jumlah));
    return { rows, total, max };
  }, [data]);

  const skala = skalaMax ?? max;
  const fillPct = (total / skala) * 100;

  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-content-secondary">Non-fungsional</span>
        <span className="font-mono text-[11px] tabular-nums text-content-tertiary">{total}</span>
      </div>
      <div
        className="h-5 w-full overflow-hidden rounded bg-surface-sunken"
        role="img"
        aria-label={`Non-fungsional: ${total} pegawai, ${rows.map((r) => `${r.fullLabel} ${r.jumlah}`).join(", ")}`}
      >
        <div
          className="flex h-full transition-[width] duration-500 ease-out motion-reduce:transition-none"
          style={{ width: `${fillPct}%` }}
        >
          {rows.map((r) => {
            const share = r.jumlah / Math.max(1, total);
            return (
              <div
                key={r.kode}
                className="h-full"
                style={{ flexGrow: r.jumlah, backgroundColor: r.color }}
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
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 px-1 text-[11px] font-medium text-content-tertiary">
        {rows.map((r) => (
          <span key={r.kode} className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: r.color }} />
            {r.shortLabel} <span className="tabular-nums">{r.jumlah}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** True jika ada minimal satu kategori non-fungsional dengan jumlah > 0. */
export function hasNonFungsionalData(data: KategoriJumlah[]): boolean {
  return data.some((j) => j.kode !== "FUNGSIONAL" && j.jumlah > 0);
}
