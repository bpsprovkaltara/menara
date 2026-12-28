"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { cn } from "@/presentation/lib/utils";
import { useCountUp } from "@/presentation/hooks/use-count-up";
import { fadeUp, staggerContainer, staggerItem, transitionEnter } from "@/shared/lib/motion";

/**
 * Babak pembuka tiap halaman ringkasan modul. Kartu putih polos (tanpa garis
 * aksen di tepi): label kecil bertitik amber, angka utama dalam IBM Plex Sans
 * yang sama dengan teks lain (bukan font display), kalimat takeaway, tautan
 * kerja opsional, dan kolom `aside` untuk infografis. Angka pendukung tidak
 * lagi berupa pil warna-warni, melainkan satu strip statistik di kaki kartu:
 * label di atas, angka di bawah, dipisah garis tipis.
 */
export function InsightBand({
  kicker,
  value,
  valueSuffix,
  headline,
  chips,
  chipsExtra,
  aside,
  className,
}: {
  /** Label kecil di atas angka, dalam sentence case (mis. "Pemenuhan formasi · 2026"). */
  kicker: string;
  value: number;
  valueSuffix?: string;
  headline: ReactNode;
  /** Angka pendukung; tampil sebagai strip statistik di kaki kartu. */
  chips?: { label: string; value: ReactNode }[];
  /**
   * Elemen tambahan di bawah kalimat takeaway — mis. tautan ke antrean kerja.
   * Boleh membawa markup sendiri (tautan, pemisah).
   */
  chipsExtra?: ReactNode;
  aside?: ReactNode;
  className?: string;
}) {
  const display = useCountUp(value);
  const adaStatistik = Boolean(chips && chips.length > 0);

  return (
    <motion.section
      aria-label={kicker}
      className={cn(
        "overflow-hidden rounded-2xl border border-border-subtle bg-[hsl(var(--surface-raised))] shadow-elevation-1",
        className
      )}
      variants={fadeUp}
      initial="hidden"
      animate="visible"
    >
      <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 text-sm font-medium text-content-secondary">
            <span className="h-2 w-2 rounded-full bg-brand-accent" aria-hidden />
            {kicker}
          </p>
          <p className="mt-3 flex items-baseline gap-2 font-sans text-content-primary">
            <span className="text-6xl font-semibold leading-none tracking-tight">{display}</span>
            {valueSuffix && (
              <span className="text-xl font-medium text-content-secondary">{valueSuffix}</span>
            )}
          </p>
          <p className="mt-3 max-w-prose text-sm leading-relaxed text-content-secondary">
            {headline}
          </p>
          {chipsExtra && <div className="mt-4 flex flex-wrap items-center gap-2">{chipsExtra}</div>}
        </div>
        {aside && (
          <motion.div
            className="shrink-0"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ ...transitionEnter, delay: 0.04 }}
          >
            {aside}
          </motion.div>
        )}
      </div>
      {adaStatistik && (
        <motion.dl
          className="grid grid-cols-2 border-t border-border-subtle bg-surface-sunken/40 sm:grid-flow-col sm:auto-cols-fr sm:grid-cols-none"
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
        >
          {chips?.map((c, i) => (
            <motion.div
              key={c.label}
              variants={staggerItem}
              className={cn(
                "min-w-0 px-6 py-4 sm:px-8",
                // Garis pemisah: kolom kanan di layar sempit, setiap kolom setelah pertama di layar lebar.
                i % 2 === 1 && "border-l border-border-subtle",
                i >= 2 && "border-t border-border-subtle sm:border-t-0",
                i > 0 && "sm:border-l"
              )}
            >
              <dt className="truncate text-xs text-content-tertiary">{c.label}</dt>
              <dd className="mt-1 text-xl font-semibold text-content-primary">{c.value}</dd>
            </motion.div>
          ))}
        </motion.dl>
      )}
    </motion.section>
  );
}
