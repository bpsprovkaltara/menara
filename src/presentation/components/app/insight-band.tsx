"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { cn } from "@bpsprovkaltara/design-system";
import { useCountUp } from "@/presentation/hooks/use-count-up";
import { fadeUp, staggerContainer, staggerItem } from "@/shared/lib/motion";

const CHIP_TINT = ["bg-brand-primary/10 text-brand-primary", "bg-brand-accent/15 text-content-accent"];

/**
 * Babak pembuka tiap modul: kicker + angka besar count-up + kalimat takeaway,
 * dengan chip ringkasan dan slot aside opsional (podium, dsb). Varian card
 * terang beraksen amber — beda dari gradient gelap DashboardHero, supaya
 * hero dashboard utama tetap paling "spesial".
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
  kicker: string;
  value: number;
  valueSuffix?: string;
  headline: ReactNode;
  chips?: { label: string; value: ReactNode }[];
  /**
   * Elemen tambahan di deret chip yang sama — mis. chip yang bisa diklik ke
   * antrean kerja. Dipisahkan sendiri dari `chips` karena `chips` adalah angka
   * statis bertint, sedangkan slot ini boleh membawa markup sendiri (tautan,
   * pemisah). Dipakai kalau chip tambahan itu satu napas dengan chip angka;
   * kalau isinya blok tersendiri, pakai `aside`.
   */
  chipsExtra?: ReactNode;
  aside?: ReactNode;
  className?: string;
}) {
  const display = useCountUp(value);

  return (
    <motion.div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-border-subtle bg-[hsl(var(--surface-raised))] p-6 shadow-elevation-1 sm:p-8",
        className
      )}
      variants={fadeUp}
      initial="hidden"
      animate="visible"
    >
      <span className="absolute inset-y-0 left-0 w-1 bg-brand-accent" aria-hidden />
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-content-tertiary">
            {kicker}
          </p>
          <p className="mt-1 font-display text-5xl font-semibold tabular-nums text-content-primary">
            {display}
            {valueSuffix && (
              <span className="ml-1.5 text-lg font-medium text-content-tertiary">
                {valueSuffix}
              </span>
            )}
          </p>
          <p className="mt-2 max-w-prose text-sm text-content-secondary">
            {headline}
          </p>
          {((chips && chips.length > 0) || chipsExtra) && (
            <motion.div
              className="mt-4 flex flex-wrap gap-2"
              variants={staggerContainer}
              initial="hidden"
              animate="visible"
            >
              {chips?.map((c, i) => (
                <motion.span
                  key={c.label}
                  variants={staggerItem}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium",
                    CHIP_TINT[i % CHIP_TINT.length]
                  )}
                >
                  {c.label}
                  <span className="tabular-nums font-semibold">{c.value}</span>
                </motion.span>
              ))}
              {chipsExtra}
            </motion.div>
          )}
        </div>
        {aside && (
          <motion.div
            className="shrink-0"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1], delay: 0.08 }}
          >
            {aside}
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}
