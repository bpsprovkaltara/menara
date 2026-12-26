/**
 * Token motion Menara — product UI (bukan brand/marketing).
 * Durasi mengikuti token DS (fast 120 ms, base 200 ms, slow 320 ms) dan
 * ease-out expo DS; hormati reducedMotion via MotionConfig.
 */
import type { Transition, Variants } from "motion/react";

/** ease-out-expo — decisive, tanpa bounce/elastic */
export const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

/** DS `--motion-duration-fast` */
export const transitionFast: Transition = {
  duration: 0.12,
  ease: EASE_OUT_EXPO,
};

/** DS `--motion-duration-base` */
export const transitionBase: Transition = {
  duration: 0.2,
  ease: EASE_OUT_EXPO,
};

/** DS `--motion-duration-slow` */
export const transitionEnter: Transition = {
  duration: 0.32,
  ease: EASE_OUT_EXPO,
};

/** Fade + naik tipis — entrance section / kartu */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: transitionEnter,
  },
};

/** Hanya opacity — aman untuk reduced-motion (transform dimatikan) */
export const fadeOnly: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: transitionBase,
  },
};

/** Parent stagger untuk grid/list sibling */
export const staggerContainer: Variants = {
  hidden: {},
  visible: {
    transition: {
      // Standar motion BPS: jeda ≤ 40 ms per item.
      staggerChildren: 0.04,
      delayChildren: 0.04,
    },
  },
};

export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: transitionEnter,
  },
};

/** Morph konten saat key berubah (ganti satker, dsb.) */
export const swapContent: Variants = {
  initial: { opacity: 0, y: 6 },
  animate: {
    opacity: 1,
    y: 0,
    transition: transitionBase,
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: transitionFast,
  },
};

export const tapScale = { scale: 0.97 };
export const hoverLift = { y: -1 };

/** Konten dialog yang dibuka dari button */
export const dialogPop: Variants = {
  initial: { opacity: 0, y: 10, scale: 0.98 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: transitionEnter,
  },
  exit: {
    opacity: 0,
    y: 6,
    scale: 0.98,
    transition: transitionFast,
  },
};

/** Panel drawer kanan */
export const drawerSlide: Variants = {
  initial: { opacity: 0, x: 28 },
  animate: {
    opacity: 1,
    x: 0,
    transition: transitionEnter,
  },
  exit: {
    opacity: 0,
    x: 16,
    transition: transitionFast,
  },
};

/**
 * Panel/banner yang muncul akibat event (preview, error, sukses, konfirmasi).
 * Dipakai lewat <EventReveal show={…}>.
 */
export const eventReveal: Variants = {
  initial: { opacity: 0, y: 8 },
  animate: {
    opacity: 1,
    y: 0,
    transition: transitionBase,
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: transitionFast,
  },
};
