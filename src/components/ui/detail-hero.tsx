"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { Card, cn } from "@bpsprovkaltara/design-system";
import { BackLink } from "./back-link";
import {
  DEFAULT_HERO_THEME,
  renderHeroPattern,
  type HeroTheme,
  type HeroTier,
} from "./detail-hero-theme";
import { fadeUp, transitionEnter } from "@/shared/lib/motion";

/**
 * Hero header for detail pages: a back link, an avatar/initial (or icon) chip,
 * a title + subtitle, and a row of status badges. Gives every detail page a
 * consistent, prominent header.
 *
 * Background full-card bertema (gradient + pattern SVG) — tema per rumpun
 * jabatan via `resolveHeroTheme` (detail-hero-theme.tsx); tanpa prop `theme`
 * jatuh ke tema default (kompatibel dengan pemakaian lama).
 */
export function DetailHero({
  backHref,
  backLabel,
  title,
  subtitle,
  badges,
  icon,
  actions,
  theme,
  className,
}: {
  backHref: string;
  backLabel: string;
  title: string;
  subtitle?: ReactNode;
  badges?: ReactNode;
  /** Custom leading visual; defaults to the title's first initial. */
  icon?: ReactNode;
  /** Optional action buttons rendered beside the title. */
  actions?: ReactNode;
  /** Hasil `resolveHeroTheme`; kosong = tema default. */
  theme?: { theme: HeroTheme; tier: HeroTier };
  className?: string;
}) {
  const t = theme?.theme ?? DEFAULT_HERO_THEME;
  const tier = theme?.tier ?? 2;
  const light = t.fg === "light";

  return (
    <motion.div
      className={cn("space-y-4", className)}
      variants={fadeUp}
      initial="hidden"
      animate="visible"
    >
      <BackLink href={backHref} label={backLabel} />

      <Card className="relative overflow-hidden rounded-2xl border-border-subtle shadow-elevation-1">
        {/* Layer gradient + pattern; konten relative di atasnya */}
        <div className={cn("absolute inset-0", t.bg)} />
        {renderHeroPattern(t.key, tier)}

        <div className="relative">
          <div className="flex flex-col gap-3 p-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <motion.div
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-card text-2xl font-semibold uppercase text-brand-primary shadow-elevation-2 ring-1 ring-border-subtle [&_svg]:h-7 [&_svg]:w-7"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={transitionEnter}
              >
                {icon ?? title.charAt(0)}
              </motion.div>
              <div className="min-w-0 flex-1 pt-1">
                <h1
                  className={cn(
                    "font-display truncate text-2xl font-semibold",
                    light ? "text-white" : "text-content-primary"
                  )}
                >
                  {title}
                </h1>
                {subtitle && (
                  <p
                    className={cn(
                      "mt-0.5 truncate text-sm",
                      light ? "text-white/75" : "text-content-secondary"
                    )}
                  >
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
            {actions && (
              // Chip bg-card di fg light: tombol outline (teks gelap) tetap terbaca.
              <div className={cn("shrink-0", light && "rounded-md bg-card shadow-elevation-1")}>
                {actions}
              </div>
            )}
          </div>
          {badges && (
            <motion.div
              className="px-6 pb-6"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ ...transitionEnter, delay: 0.08 }}
            >
              {/* Scrim bg-card di fg light: badge outline (teks gelap) tetap AA. */}
              <div
                className={cn(
                  "flex w-fit flex-wrap gap-2",
                  light && "rounded-lg bg-card/90 p-1.5 backdrop-blur"
                )}
              >
                {badges}
              </div>
            </motion.div>
          )}
        </div>
      </Card>
    </motion.div>
  );
}
