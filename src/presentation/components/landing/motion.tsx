"use client";

import { AnimatePresence, LazyMotion, MotionConfig, type Transition, type Variants } from "motion/react";
import * as m from "motion/react-m";
import type { ReactNode } from "react";

/** Fitur animasi Motion diunduh terpisah, setelah halaman tampil. */
const loadFeatures = () => import("./motion-features").then((module) => module.default);

/** Cepat di awal, mendarat pelan, tanpa pantulan; sama dengan halaman depan Kinara. */
export const EASE = [0.2, 0.8, 0.2, 1] as const;
const settle: Transition = { duration: 0.9, ease: EASE };

/**
 * Akar gerak halaman depan. `reducedMotion="user"` mematikan gerak pindah (transform) bagi pengunjung
 * yang meminta gerak dikurangi; konten tetap muncul dengan pudar saja. Gerak yang memakai `clip-path`
 * atau `pathLength` tidak ikut ditahan, jadi bagian itu memeriksa `useReducedMotion()` sendiri.
 */
export function MotionRoot({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion="user" transition={settle}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}

/** Naik pelan sambil memudar masuk. */
export const rise: Variants = { hidden: { opacity: 0, y: 28 }, show: { opacity: 1, y: 0 } };
/** Seperti `rise`, dengan jarak lebih pendek untuk butir daftar. */
export const nudge: Variants = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } } };
/** Hanya memudar. */
export const fade: Variants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.6, ease: EASE } } };
/** Menjalankan anak-anaknya bergiliran. */
export const group = (stagger = 0.1, delay = 0): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: stagger, delayChildren: delay } },
});
/**
 * Untuk gerak dikurangi: langsung terbuka. Keadaan awalnya harus tetap sama dengan HTML dari server;
 * tanpa varian, `clip-path` dari server tertinggal dan gambarnya tidak pernah terlihat.
 */
export const opened = ({ hidden }: Variants): Variants => ({ hidden, show: { clipPath: "inset(0% 0% 0% 0%)", transition: { duration: 0 } } });
/** Dijalankan sekali ketika bagiannya mulai terlihat. */
export const inView = (amount = 0.3) => ({ initial: "hidden", whileInView: "show", viewport: { once: true, amount } }) as const;

/** Nilai yang berganti memudar keluar ke atas, nilai barunya naik masuk di tempat yang sama. */
export function Swap({ value }: { value: string }) {
  return (
    <span className="grid">
      <AnimatePresence initial={false}>
        <m.span
          key={value}
          className="[grid-area:1/1]"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } }}
          exit={{ opacity: 0, y: -10, transition: { duration: 0.2, ease: "easeIn" } }}
        >
          {value}
        </m.span>
      </AnimatePresence>
    </span>
  );
}
