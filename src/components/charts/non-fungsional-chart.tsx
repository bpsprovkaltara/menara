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
export function NonFungsionalChart({ data }: { data: KategoriJumlah[] }) {
  const { rows, max } = useMemo(() => {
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
    const max = Math.max(1, ...rows.map((r) => r.jumlah));
    return { rows, max };
  }, [data]);

  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <div key={r.kode} className="flex items-center gap-2">
          <span
            className="w-28 shrink-0 truncate text-[11px] text-content-tertiary"
            title={r.fullLabel}
          >
            {r.shortLabel}
          </span>
          <div className="h-4 flex-1 rounded bg-surface-sunken">
            <div
              className="h-full rounded transition-[width] duration-500 ease-out motion-reduce:transition-none"
              style={{
                width: `${Math.max((r.jumlah / max) * 100, 4)}%`,
                backgroundColor: r.color,
              }}
            />
          </div>
          <span className="w-6 shrink-0 text-right text-[11px] font-semibold tabular-nums text-content-primary">
            {r.jumlah}
          </span>
        </div>
      ))}
    </div>
  );
}

/** True jika ada minimal satu kategori non-fungsional dengan jumlah > 0. */
export function hasNonFungsionalData(data: KategoriJumlah[]): boolean {
  return data.some((j) => j.kode !== "FUNGSIONAL" && j.jumlah > 0);
}
