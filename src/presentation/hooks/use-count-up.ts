"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";

/**
 * Animasikan angka dari nilai sebelumnya ke `value` lewat requestAnimationFrame
 * (±500ms, easeOutCubic). Dipakai untuk total pegawai di hero band saat ganti
 * satker — pelengkap animasi layout dari library `motion`.
 */
export function useCountUp(value: number, durationMs = 500): number {
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const from = fromRef.current;
    const to = value;
    if (from === to) return;
    if (prefersReducedMotion) return;

    let raf = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3); // easeOutCubic
      const nilai = Math.round(from + (to - from) * eased);
      // Selalu simpan posisi terakhir supaya interupsi (ganti satker cepat)
      // melanjutkan dari angka yang sedang tampil, bukan dari nilai lama.
      fromRef.current = nilai;
      setDisplay(nilai);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(raf);
  }, [value, durationMs, prefersReducedMotion]);

  return prefersReducedMotion ? value : display;
}
