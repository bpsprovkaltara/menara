"use client";

import type { ReactNode } from "react";
import { AnimatePresence, motion, type Variants } from "motion/react";
import { eventReveal } from "@/shared/lib/motion";

/**
 * Reveal/exit untuk UI yang muncul akibat event button (preview, banner,
 * konfirmasi, progress, hasil). Wrapper tipikal:
 *
 * ```tsx
 * <EventReveal show={state === "preview"}>
 *   <PreviewPanel />
 * </EventReveal>
 * ```
 */
export function EventReveal({
  show,
  children,
  className,
  variants = eventReveal,
  id = "event-reveal",
}: {
  show: boolean;
  children: ReactNode;
  className?: string;
  variants?: Variants;
  /** Key stabil per slot — bedakan jika beberapa EventReveal sibling. */
  id?: string;
}) {
  return (
    <AnimatePresence mode="wait">
      {show ? (
        <motion.div
          key={id}
          className={className}
          variants={variants}
          initial="initial"
          animate="animate"
          exit="exit"
        >
          {children}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
