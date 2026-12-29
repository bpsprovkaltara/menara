"use client";

/**
 * PROTOTIPE (cabang proto/landing-grafik-kursi, tidak untuk di-merge): tiga alternatif grafik kursi
 * proyeksi di bagian "Terencana". Dipilih lewat `?grafik=jendela|kursi|bilah`.
 */
import * as m from "motion/react-m";
import { useReducedMotion, type Variants } from "motion/react";
import { cn } from "@/presentation/lib/utils";
import { EASE, nudge } from "./motion";

export type Unit = { name: string; need: number[]; have: number[]; plan: number[] };
export type Grafik = "jendela" | "kursi" | "bilah";

const tone = (seat: number, have: number, plan: number) => (seat < have ? "isi" : seat < have + plan ? "rencana" : "kosong");

/* ------------------------------------------------------------ A. Menara berjendela */

const naik: Variants = {
  hidden: { clipPath: "inset(100% 0% 0% 0%)" },
  show: (index: number) => ({ clipPath: "inset(0% 0% 0% 0%)", transition: { duration: 0.9, ease: EASE, delay: 0.1 + index * 0.08 } }),
};

/** Tiap satuan kerja satu menara; satu jendela satu kursi, menyala dari lantai bawah. */
function Jendela({ units, at }: { units: Unit[]; at: number }) {
  const still = useReducedMotion();
  return (
    <div className="mt-12">
      <ul className="m-0 grid list-none grid-cols-3 items-end gap-x-6 gap-y-10 p-0 sm:gap-x-10 lg:grid-cols-6">
        {units.map(({ name, need, have, plan }, index) => (
          <m.li key={name} variants={nudge} className="m-0 flex flex-col items-center">
            <m.div
              aria-hidden
              variants={still ? undefined : naik}
              custom={index}
              className="flex w-full max-w-[7.5rem] flex-col items-center"
            >
              {/* Atap tipis di puncak menara. */}
              <span className="mb-1.5 h-1 w-2/5 rounded-full bg-dune/70" />
              <div className="grid w-full grid-cols-4 gap-[3px] rounded-t-sm border border-b-0 border-dune/40 p-[5px] [direction:rtl]">
                {Array.from({ length: Math.ceil(need[at] / 4) * 4 }, (_, slot) => {
                  // Diisi dari bawah: slot terbalik agar lantai dasar muncul di bawah.
                  const seat = Math.ceil(need[at] / 4) * 4 - 1 - slot;
                  if (seat >= need[at]) return <span key={slot} className="h-3.5 sm:h-4" />;
                  const state = tone(seat, have[at], plan[at]);
                  return (
                    <span
                      key={slot}
                      style={{ transitionDelay: `${Math.floor(seat / 4) * 25}ms` }}
                      className={cn(
                        "h-3.5 rounded-[2px] transition-colors duration-500 sm:h-4",
                        state === "isi" ? "bg-dune" : state === "rencana" ? "bg-lamp shadow-[0_0_10px_rgba(251,191,36,0.55)]" : "bg-white/[0.07] ring-1 ring-dune/35 ring-inset",
                      )}
                    />
                  );
                })}
              </div>
            </m.div>
            <span aria-hidden className="h-px w-full bg-dune/60" />
            <span className="mt-3 text-base sm:text-lg">{name}</span>
            <span className="text-sm text-glow tabular-nums">
              {have[at]} dari {need[at]}
            </span>
          </m.li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------ B. Setengah lingkaran kursi */

/**
 * Letak kursi pada setengah lingkaran, diurutkan dari kiri ke kanan supaya warnanya mengisi seperti ruang sidang.
 * Jumlah baris dipilih agar jarak antarkursi sepanjang busur kira-kira sama dengan jarak antarbaris.
 */
function hemicycle(count: number) {
  const inner = 0.5;
  const outer = 46;
  const layout = (rows: number) => Array.from({ length: rows }, (_, row) => inner + ((1 - inner) * row) / (rows - 1));
  const spread = (rows: number) => {
    const radii = layout(rows);
    const arc = (Math.PI * outer * radii.reduce((sum, radius) => sum + radius, 0)) / count;
    const gap = (outer * (1 - inner)) / (rows - 1);
    return { radii, gap: Math.min(arc, gap), off: Math.abs(Math.log(arc / gap)) };
  };
  const best = [2, 3, 4, 5, 6].map(spread).reduce((a, b) => (b.off < a.off ? b : a));
  const total = best.radii.reduce((sum, radius) => sum + radius, 0);
  let left = count;
  const seats: { x: number; y: number; angle: number }[] = [];
  best.radii.forEach((radius, row) => {
    const here = row === best.radii.length - 1 ? left : Math.round((count * radius) / total);
    left -= here;
    for (let index = 0; index < here; index += 1) {
      const angle = here === 1 ? Math.PI / 2 : Math.PI - (Math.PI * index) / (here - 1);
      seats.push({ x: 50 + outer * radius * Math.cos(angle), y: 50 - outer * radius * Math.sin(angle), angle });
    }
  });
  // Ukuran titik sama di semua satuan kerja supaya bisa dibandingkan.
  return { seats: seats.sort((a, b) => b.angle - a.angle || a.y - b.y), dot: 3.2 };
}

const muncul: Variants = {
  hidden: { opacity: 0 },
  show: (index: number) => ({ opacity: 1, transition: { duration: 0.6, ease: EASE, delay: 0.1 + index * 0.08 } }),
};

function Kursi({ units, at }: { units: Unit[]; at: number }) {
  return (
    <ul className="m-0 mt-12 grid list-none grid-cols-2 gap-x-6 gap-y-10 p-0 sm:gap-x-12 lg:grid-cols-3">
      {units.map(({ name, need, have, plan }, index) => {
        const { seats, dot } = hemicycle(need[at]);
        return (
          <m.li key={name} variants={nudge} className="m-0">
            <m.svg aria-hidden viewBox="0 -2 100 56" variants={muncul} custom={index} className="block w-full overflow-visible">
              {seats.map(({ x, y }, seat) => {
                const state = tone(seat, have[at], plan[at]);
                return (
                  <circle
                    key={seat}
                    cx={x}
                    cy={y}
                    r={dot}
                    style={{ transitionDelay: `${seat * 12}ms` }}
                    className={cn(
                      "transition-[fill,stroke] duration-500",
                      state === "isi" ? "fill-dune stroke-dune" : state === "rencana" ? "fill-lamp stroke-lamp" : "fill-transparent stroke-dune/50",
                    )}
                    strokeWidth={0.5}
                  />
                );
              })}
              <text x="50" y="49" textAnchor="middle" className="fill-white text-[15px] font-semibold tabular-nums">
                {need[at] - have[at]}
              </text>
            </m.svg>
            <p className="mt-2 mb-0 text-center text-base sm:text-lg">{name}</p>
            <p className="m-0 text-center text-sm text-glow tabular-nums">
              {need[at] - have[at]} kosong, {plan[at]} direncanakan
            </p>
          </m.li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------ C. Bilah halus */

function Bilah({ units, at }: { units: Unit[]; at: number }) {
  const most = Math.max(...units.flatMap(({ need }) => need));
  const pct = (value: number) => `${(value / most) * 100}%`;
  return (
    <dl className="mt-12 mb-0 grid gap-y-7">
      {units.map(({ name, need, have, plan }) => (
        <m.div key={name} variants={nudge} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 gap-y-2.5">
          <dt className="text-lg">{name}</dt>
          <dd className="m-0 text-sm text-glow tabular-nums">
            <span className="text-lg text-white">{have[at]}</span> / {need[at]}
            <span className="ml-4 hidden sm:inline">
              {need[at] - have[at]} kosong, {plan[at]} direncanakan
            </span>
          </dd>
          <dd aria-hidden className="relative col-span-2 m-0 h-2.5">
            {/* Lintasan sepanjang kebutuhan; isi dan rencana tumbuh dari kiri. */}
            <span className="absolute inset-y-0 left-0 rounded-full bg-dune/25 transition-[width] duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)]" style={{ width: pct(need[at]) }} />
            <span
              className="absolute inset-y-0 left-0 rounded-full bg-lamp transition-[width] duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
              style={{ width: pct(have[at] + plan[at]) }}
            />
            <span className="absolute inset-y-0 left-0 rounded-full bg-dune transition-[width] duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)]" style={{ width: pct(have[at]) }} />
            <span
              className="absolute -inset-y-1.5 w-0.5 rounded-full bg-white transition-[left] duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
              style={{ left: `calc(${pct(need[at])} - 1px)` }}
            />
          </dd>
        </m.div>
      ))}
    </dl>
  );
}

export function KursiAlternatif({ grafik, units, at }: { grafik: Grafik; units: Unit[]; at: number }) {
  if (grafik === "jendela") return <Jendela units={units} at={at} />;
  if (grafik === "kursi") return <Kursi units={units} at={at} />;
  return <Bilah units={units} at={at} />;
}

/** Legenda untuk alternatif; tanda kecilnya mengikuti bentuk tiap alternatif. */
export function LegendaAlternatif({ grafik }: { grafik: Grafik }) {
  const shape = grafik === "kursi" ? "size-3 rounded-full" : grafik === "bilah" ? "h-2.5 w-5 rounded-full" : "h-4 w-3.5 rounded-[2px]";
  return (
    <p className="mt-10 mb-0 flex flex-wrap gap-x-8 gap-y-2">
      {[
        ["bg-dune", "Terisi"],
        ["bg-lamp", "Ada rencana promosi, mutasi, atau pengadaan"],
        [grafik === "bilah" ? "bg-dune/25" : "ring-1 ring-dune/50 ring-inset", "Kosong"],
      ].map(([color, label]) => (
        <span key={label} className="flex items-center gap-3">
          <span aria-hidden className={cn(shape, color)} />
          {label}
        </span>
      ))}
    </p>
  );
}
