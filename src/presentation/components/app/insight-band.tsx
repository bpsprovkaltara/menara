"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { cn } from "@/presentation/lib/utils";
import { useCountUp } from "@/presentation/hooks/use-count-up";
import { fadeUp, staggerContainer, staggerItem, transitionEnter } from "@/shared/lib/motion";

/**
 * Babak pembuka tiap halaman ringkasan modul. Kartu putih polos: label kecil
 * bertitik amber, angka utama dalam IBM Plex Sans, kalimat takeaway, angka
 * pendukung sebagai satu baris teks ringkas (angka tebal + label, bukan kotak
 * KPI), tautan kerja opsional, dan kolom `aside` untuk infografis.
 *
 * Kartu ini container query (`@container`): bila lebarnya kurang dari
 * `@2xl` (mis. berdampingan dengan PanelGrafik di layar lebar), `aside` turun
 * ke bawah teks; bila lebar, `aside` berada di kanan.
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
  /** Angka pendukung; tampil sebagai satu baris ringkas di bawah kalimat takeaway. */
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

  return (
    <motion.section
      aria-label={kicker}
      className={cn(
        "@container overflow-hidden rounded-2xl border border-border-subtle bg-[hsl(var(--surface-raised))] shadow-elevation-1",
        className
      )}
      variants={fadeUp}
      initial="hidden"
      animate="visible"
    >
      <div className="flex h-full flex-col gap-5 p-5 sm:p-6 @2xl:flex-row @2xl:items-center @2xl:justify-between @2xl:gap-8">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 text-sm font-medium text-content-secondary">
            <span className="h-2 w-2 rounded-full bg-brand-accent" aria-hidden />
            {kicker}
          </p>
          <p className="mt-2 flex items-baseline gap-2 font-sans text-content-primary">
            <span className="text-5xl font-semibold leading-none tracking-tight @2xl:text-6xl">
              {display}
            </span>
            {valueSuffix && (
              <span className="text-lg font-medium text-content-secondary">{valueSuffix}</span>
            )}
          </p>
          <p className="mt-3 max-w-prose text-sm leading-relaxed text-content-secondary">
            {headline}
          </p>
          {chips && chips.length > 0 && (
            <motion.dl
              className="mt-4 flex flex-wrap items-baseline gap-x-5 gap-y-1.5 text-sm"
              variants={staggerContainer}
              initial="hidden"
              animate="visible"
            >
              {chips.map((c) => (
                <motion.div
                  key={c.label}
                  variants={staggerItem}
                  className="flex items-baseline gap-1.5"
                >
                  {/* dt dulu demi semantik; angka tampil lebih dulu lewat `order`. */}
                  <dt className="order-last text-content-tertiary">{c.label}</dt>
                  <dd className="font-semibold tabular-nums text-content-primary">{c.value}</dd>
                </motion.div>
              ))}
            </motion.dl>
          )}
          {chipsExtra && <div className="mt-4 flex flex-wrap items-center gap-2">{chipsExtra}</div>}
        </div>
        {aside && (
          <motion.div
            className="w-full @2xl:w-auto @2xl:shrink-0"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ ...transitionEnter, delay: 0.04 }}
          >
            {aside}
          </motion.div>
        )}
      </div>
    </motion.section>
  );
}
