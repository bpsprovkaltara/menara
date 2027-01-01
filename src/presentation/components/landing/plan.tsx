"use client";

import { useReducedMotion, type Variants } from "motion/react";
import * as m from "motion/react-m";
import { useState } from "react";
import { cn } from "@/presentation/lib/utils";
import { EASE, fade, group, inView, nudge, opened, rise, Swap } from "./motion";

const YEARS = [2026, 2027, 2028, 2029, 2030];
/** Contoh kebutuhan, ketersediaan, dan rencana pengisian per tahun. */
const UNITS = [
  { name: "Provinsi", need: [44, 46, 46, 48, 48], have: [41, 40, 38, 37, 35], plan: [1, 3, 5, 6, 8] },
  { name: "Bulungan", need: [22, 22, 24, 24, 24], have: [20, 20, 19, 18, 18], plan: [1, 2, 3, 4, 4] },
  { name: "Malinau", need: [20, 20, 20, 22, 22], have: [16, 16, 15, 15, 14], plan: [2, 3, 4, 4, 6] },
  { name: "Nunukan", need: [22, 24, 24, 24, 24], have: [19, 19, 18, 18, 17], plan: [1, 3, 4, 5, 6] },
  { name: "Tana Tidung", need: [16, 16, 18, 18, 18], have: [12, 12, 12, 11, 11], plan: [2, 3, 4, 5, 5] },
  { name: "Tarakan", need: [24, 24, 24, 26, 26], have: [23, 22, 22, 21, 20], plan: [0, 1, 2, 3, 4] },
];

/** Kebutuhan terbesar di antara semua tahun; skalanya tetap supaya batang antartahun bisa dibandingkan. */
const MOST_SEATS = Math.max(...YEARS.map((_, at) => total("need", at)));
const MOST_IN_UNIT = Math.max(...UNITS.flatMap((unit) => unit.need));
function total(part: "need" | "have" | "plan", at: number) {
  return UNITS.reduce((sum, unit) => sum + unit[part][at], 0);
}

/** Satu batang kursi: bingkainya kebutuhan, isinya yang terisi lalu yang direncanakan; sisanya dibiarkan kosong. */
function Seats({ need, have, plan, most, upright }: { need: number; have: number; plan: number; most: number; upright?: boolean }) {
  const share = (seats: number) => `${(seats / most) * 100}%`;
  const place = (from: number, size: string) => ({ [upright ? "bottom" : "left"]: share(from), [upright ? "height" : "width"]: size });
  const part = cn(
    "absolute rounded-[3px] transition-[left,width] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
    upright ? "inset-x-0" : "inset-y-0",
  );
  return (
    <>
      <span className={cn(part, "ring-[1.5px] ring-dune/70 ring-inset")} style={place(0, share(need))} />
      <span className={cn(part, "bg-brick")} style={place(0, `calc(${share(have)} - 2px)`)} />
      <span className={cn(part, "bg-lamp")} style={place(have, share(plan))} />
    </>
  );
}

/** Batang tumbuh dari garis dasarnya, bergiliran: kolom ke atas, baris ke kanan. */
const grow = (hidden: string): Variants => ({
  hidden: { clipPath: hidden },
  show: (index: number) => ({ clipPath: "inset(0% 0% 0% 0%)", transition: { duration: 0.9, ease: EASE, delay: 0.1 + index * 0.08 } }),
});
const upward = grow("inset(100% 0% 0% 0%)");
const rightward = grow("inset(0% 100% 0% 0%)");

const scope = "font-(family-name:--font-body) text-lg font-semibold tracking-normal sm:text-xl";

/** Proyeksi kursi: lima kolom tahun untuk seluruh provinsi, lalu satu batang per satuan kerja pada tahun yang dipilih. */
export function Plan() {
  const [at, setAt] = useState(2);
  const still = useReducedMotion();
  const empty = total("need", at) - total("have", at);
  const planned = total("plan", at);
  return (
    <m.div {...inView(0.15)} variants={group(0.08)} className="mt-12 lg:mt-16">
      <m.p variants={rise} role="status" className="m-0 max-w-[30ch] text-2xl leading-snug sm:text-3xl">
        <Swap
          value={`Pada ${YEARS[at]}, ${empty} dari ${total("need", at)} kursi kosong. ${planned} sudah ada rencananya, ${empty - planned} belum.`}
        />
      </m.p>
      <m.p variants={fade} className="mt-6 mb-0 flex flex-wrap gap-x-8 gap-y-2">
        {[
          ["bg-brick", "Terisi"],
          ["bg-lamp", "Kosong, sudah direncanakan"],
          ["ring-[1.5px] ring-dune/70 ring-inset", "Kosong, belum ada rencana"],
        ].map(([tone, label]) => (
          <span key={label} className="flex items-center gap-3">
            <span aria-hidden className={cn("size-3.5 rounded-[3px]", tone)} />
            {label}
          </span>
        ))}
      </m.p>
      <div className="mt-12 grid gap-x-20 gap-y-16 lg:grid-cols-2">
        {/* Kolom tahun sekaligus pemilihnya; satu pil kuning bergeser ke tahun yang dipilih. */}
        <div>
          <m.h3 variants={nudge} className={scope}>
            Seluruh Kalimantan Utara
          </m.h3>
          <div role="group" aria-label="Tahun proyeksi" className="relative mt-8 grid grid-cols-5">
            <span
              aria-hidden
              className="absolute bottom-0 left-0 h-11 w-1/5 px-1 transition-transform duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] sm:px-3"
              style={{ transform: `translateX(${at * 100}%)` }}
            >
              <span className="block h-full rounded-full bg-lamp" />
            </span>
            {YEARS.map((year, index) => {
              const need = total("need", index);
              const have = total("have", index);
              return (
                <button
                  key={year}
                  type="button"
                  aria-pressed={index === at}
                  aria-label={`${year}: ${need - have} dari ${need} kursi kosong`}
                  onClick={() => setAt(index)}
                  className="group relative cursor-pointer border-0 bg-transparent p-0 text-center"
                >
                  <m.span variants={still ? opened(upward) : upward} custom={index} className="block">
                    <span className={cn("block transition-colors duration-300", index === at ? "text-white" : "text-dune group-hover:text-white")}>
                      <span className="block text-3xl leading-none font-semibold sm:text-4xl">{need - have}</span>
                      <span className="mt-1 block text-sm sm:text-base">kosong</span>
                    </span>
                    <span
                      className={cn(
                        "relative mx-auto mt-3 block h-64 w-[64%] transition-opacity duration-300 sm:h-80",
                        index !== at && "opacity-60 group-hover:opacity-85",
                      )}
                    >
                      <Seats need={need} have={have} plan={total("plan", index)} most={MOST_SEATS} upright />
                    </span>
                  </m.span>
                  <span
                    className={cn(
                      "mt-3 flex h-11 items-center justify-center text-base font-medium tabular-nums transition-colors duration-300 sm:text-lg",
                      index === at ? "text-ink" : "text-dune group-hover:text-white",
                    )}
                  >
                    {year}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex flex-col">
          <m.h3 variants={nudge} className={scope}>
            Per satuan kerja pada {YEARS[at]}
          </m.h3>
          <ul className="m-0 mt-8 grid grow list-none content-between gap-y-5 p-0">
            {UNITS.map(({ name, need, have, plan }, index) => (
              <m.li key={name} variants={nudge} className="m-0">
                <span className="flex items-baseline justify-between gap-4">
                  <span className="text-lg">{name}</span>
                  <span className="text-glow tabular-nums">
                    {need[at] - have[at]} dari {need[at]} kosong
                  </span>
                </span>
                <m.span aria-hidden variants={still ? opened(rightward) : rightward} custom={index} className="relative mt-2 block h-5">
                  <Seats need={need[at]} have={have[at]} plan={plan[at]} most={MOST_IN_UNIT} />
                </m.span>
              </m.li>
            ))}
          </ul>
        </div>
      </div>
    </m.div>
  );
}
