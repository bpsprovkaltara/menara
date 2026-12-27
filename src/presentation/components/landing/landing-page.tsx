"use client";

import Link from "next/link";
import { lazy, Suspense, useState, type CSSProperties } from "react";
import { Button } from "@/presentation/components/ui/button";
import { cn } from "@/presentation/lib/utils";
import { useWebGL } from "./use-webgl";
import map from "./peta.json";
import Image from "next/image";
import { KinaraMark } from "./kinara-mark";

const River = lazy(() => import("./river"));

const lamp = "h-12 rounded-md bg-lamp px-7 text-base font-semibold text-ink hover:bg-white";
const wrap = "mx-auto max-w-[84rem] px-5 sm:px-10";
const act = "text-[clamp(3.25rem,12.5vw,11.5rem)] leading-[1.02]";

/** Riwayat contoh; tinggi anak tangga menunjukkan jenjang. */
const CAREER = [
  { year: "2014", title: "CPNS", place: "BPS Kabupaten Malinau", level: 0 },
  { year: "2016", title: "Statistisi Ahli Pertama", place: "BPS Kabupaten Malinau", level: 1 },
  { year: "2020", title: "Tugas belajar", place: "Magister, dua tahun", level: 1 },
  { year: "2022", title: "Statistisi Ahli Muda", place: "BPS Kota Tarakan", level: 2 },
  { year: "2027", title: "Statistisi Ahli Madya", place: "Proyeksi dari angka kredit", level: 3 },
];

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

const OFFICES = [
  { name: "BPS Provinsi Kalimantan Utara", region: null, sees: "seluruh pegawai di enam satuan kerja" },
  { name: "BPS Kabupaten Bulungan", region: "Bulungan", sees: "pegawai Bulungan saja" },
  { name: "BPS Kabupaten Malinau", region: "Malinau", sees: "pegawai Malinau saja" },
  { name: "BPS Kabupaten Nunukan", region: "Nunukan", sees: "pegawai Nunukan saja" },
  { name: "BPS Kabupaten Tana Tidung", region: "Tana Tidung", sees: "pegawai Tana Tidung saja" },
  { name: "BPS Kota Tarakan", region: "Kota Tarakan", sees: "pegawai Tarakan saja" },
];

const MODULES = [
  ["Data pegawai", "Jabatan, unit kerja, dan status."],
  ["ABK dan formasi", "Kebutuhan dibandingkan dengan yang terisi."],
  ["Kenaikan pangkat", "Angka kredit, usulan, dan proyeksi."],
  ["Mutasi dan tugas belajar", "Penilaian dengan skor terhitung."],
  ["Dokumen kepegawaian", "Berkas tersimpan bersama pemiliknya."],
  ["Dashboard pimpinan", "Statistik SDM sesuai cakupan unit."],
];

/** Titik awal tiap anak tangga pada bidang 1260 x 400. */
const STAIR = [0, 180, 480, 660, 1020, 1260];
const TREAD = (level: number) => 396 - level * 104;
/** Satu garis utuh dengan sudut membulat, supaya tidak ada sambungan antar anak tangga. */
const STAIR_LINE =
  CAREER.reduce((path, { level }, index) => {
    if (!index) return `M4 ${TREAD(0)}`;
    const before = TREAD(CAREER[index - 1].level);
    const x = STAIR[index];
    return before === TREAD(level)
      ? path
      : `${path}H${x - 14}Q${x} ${before} ${x} ${before - 14}V${TREAD(level) + 14}Q${x} ${TREAD(level)} ${x + 14} ${TREAD(level)}`;
  }, "") + "H1256";

function Career() {
  return (
    <div className="relative mt-16 lg:mt-4 lg:pt-16">
      <div className="relative">
        <svg aria-hidden viewBox="0 0 1260 400" className="hidden w-full lg:block">
          <defs>
            <linearGradient id="jenjang" gradientUnits="userSpaceOnUse" x1="950" x2="1012" y1="0" y2="0">
              <stop stopColor="var(--color-terracotta)" />
              <stop offset="1" stopColor="var(--color-lamp)" />
            </linearGradient>
            <linearGradient id="pijakan" x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="var(--color-dune)" stopOpacity="0.75" />
              <stop offset="1" stopColor="var(--color-dune)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${STAIR_LINE}H1259V400H4Z`} fill="url(#pijakan)" />
          <path d={STAIR_LINE} fill="none" stroke="url(#jenjang)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <ol className="m-0 list-none p-0">
          {CAREER.map(({ year, title, place, level }, index) => (
            <li
              key={year}
              className="relative m-0 pb-9 pl-7 last:pb-0 lg:absolute lg:bottom-(--foot) lg:left-(--from) lg:w-(--wide) lg:pr-4 lg:pb-4 lg:pl-0 lg:last:pb-4"
              style={
                {
                  "--foot": `${((400 - TREAD(level)) / 400) * 100}%`,
                  "--from": `${(STAIR[index] / 1260) * 100}%`,
                  "--wide": `${((STAIR[index + 1] - STAIR[index]) / 1260) * 100}%`,
                } as CSSProperties
              }
            >
              {/* Di ponsel garisnya tegak dan menerus dari atas ke bawah. */}
              <span
                aria-hidden
                className={cn(
                  "absolute inset-y-0 left-0 w-1 lg:hidden",
                  index === CAREER.length - 1 ? "rounded-b-full bg-lamp" : "bg-terracotta",
                  !index && "rounded-t-full",
                )}
              />
              <span className="font-(family-name:--font-headline) text-3xl leading-none font-light tabular-nums lg:text-4xl">{year}</span>
              <h3 className="mt-1.5 font-(family-name:--font-body) text-lg leading-snug font-semibold tracking-normal">{title}</h3>
              <p className="mt-0.5 mb-0 leading-snug text-ink-soft">{place}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function Plan() {
  const [at, setAt] = useState(2);
  const empty = UNITS.reduce((sum, { need, have }) => sum + need[at] - have[at], 0);
  const planned = UNITS.reduce((sum, { plan }) => sum + plan[at], 0);
  return (
    <>
      <div className="mt-14 grid items-end gap-x-16 gap-y-8 lg:grid-cols-[auto_minmax(0,1fr)]">
        <div role="group" aria-label="Tahun proyeksi" className="flex flex-wrap gap-x-4 gap-y-1 sm:gap-x-8">
          {YEARS.map((year, index) => (
            <button
              key={year}
              type="button"
              aria-pressed={index === at}
              onClick={() => setAt(index)}
              className={cn(
                "min-h-12 cursor-pointer border-0 bg-transparent p-0 font-(family-name:--font-headline) text-[clamp(1.4rem,3vw,2.75rem)] font-light tabular-nums transition-colors duration-200",
                index === at ? "text-lamp underline decoration-1 underline-offset-[0.25em]" : "text-dune hover:text-white",
              )}
            >
              {year}
            </button>
          ))}
        </div>
        <p role="status" className="m-0 text-xl leading-snug sm:text-2xl lg:text-right">
          {empty} kursi belum terisi pada {YEARS[at]}, {planned} di antaranya sudah direncanakan.
        </p>
      </div>
      <dl className="mt-10 mb-0 grid gap-y-6 lg:gap-y-4">
        {UNITS.map(({ name, need, have, plan }) => (
          <div key={name} className="grid items-center gap-x-8 gap-y-2 sm:grid-cols-[8rem_minmax(0,1fr)_4.5rem]">
            <dt className="text-lg">{name}</dt>
            <dd aria-hidden className="m-0 grid grid-cols-[repeat(24,minmax(0,1fr))] gap-[3px] lg:grid-cols-[repeat(48,minmax(0,1fr))]">
              {Array.from({ length: need[at] }, (_, seat) => (
                <span
                  key={seat}
                  className={cn(
                    "h-7 border transition-colors duration-300 lg:h-10",
                    seat < have[at] ? "border-dune bg-dune" : seat < have[at] + plan[at] ? "border-lamp bg-lamp" : "border-dune/70 bg-transparent",
                  )}
                />
              ))}
            </dd>
            <dd className="m-0 tabular-nums sm:text-right">
              {have[at]} / {need[at]}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-10 mb-0 flex flex-wrap gap-x-8 gap-y-2">
        {[
          ["border-dune bg-dune", "Terisi"],
          ["border-lamp bg-lamp", "Ada rencana promosi, mutasi, atau pengadaan"],
          ["border-dune/70", "Kosong"],
        ].map(([tone, label]) => (
          <span key={label} className="flex items-center gap-3">
            <span aria-hidden className={cn("h-5 w-3 border", tone)} />
            {label}
          </span>
        ))}
      </p>
    </>
  );
}

/** Nama wilayah sekitar; koordinatnya mengikuti bidang peta. */
const NEIGHBOURS: [string, number, number][] = [
  ["Sabah", 790, 262],
  ["Sarawak", 520, 440],
  ["Brunei", 556, 318],
  ["Kalimantan Timur", 742, 712],
  ["Kalimantan Barat", 436, 792],
  ["Sulawesi", 1106, 735],
];
const SEAS: [string, number, number][] = [
  ["Laut Sulawesi", 1030, 470],
  ["Laut Natuna Utara", 560, 215],
];
/** Letak nama dan pusat tiap wilayah Kaltara. */
const PLACES: Record<string, { at: [number, number]; label: string }> = {
  Malinau: { at: [668, 540], label: "Malinau" },
  Bulungan: { at: [812, 494], label: "Bulungan" },
  "Tana Tidung": { at: [795, 433], label: "Tana Tidung" },
  Nunukan: { at: [782, 364], label: "Nunukan" },
  "Kota Tarakan": { at: [860, 446], label: "Tarakan" },
};

function Province() {
  const [office, setOffice] = useState(0);
  const { region, name, sees } = OFFICES[office];
  const [x, y] = region ? PLACES[region].at : [730, 507];
  return (
    <section className="relative overflow-clip bg-sea lg:h-dvh lg:min-h-[46rem]">
      <div className="relative h-[27rem] overflow-clip sm:h-[34rem] lg:absolute lg:inset-0 lg:h-full">
        <svg
          viewBox="29 154 1130 706"
          preserveAspectRatio="xMidYMid slice"
          role="img"
          aria-label="Peta Kalimantan Utara beserta Sabah, Sarawak, Brunei, Kalimantan Timur, dan Sulawesi di sekitarnya"
          className="absolute top-0 left-1/2 h-full w-[calc(27rem*1.6)] -translate-x-[62%] sm:w-[calc(34rem*1.6)] lg:inset-0 lg:w-full lg:translate-x-0"
        >
          <g
            className="transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ transform: region ? `translate(730px, 507px) scale(1.12) translate(${-x}px, ${-y}px)` : "none" }}
          >
            <g className="fill-none stroke-shore" strokeLinejoin="round">
              {[22, 13, 5].map((width) => (
                <path key={width} d={map.land.join("")} strokeWidth={width} strokeOpacity={0.42} />
              ))}
            </g>
            <path d={map.land.join("")} className="fill-land stroke-sea" strokeWidth={1.2} strokeLinejoin="round" />
            <path d={map.rivers} className="fill-none stroke-sea" strokeWidth={1.3} strokeLinecap="round" />
            <path d={Object.values(map.kaltara).join("")} className="fill-terracotta stroke-terracotta" strokeWidth={3} strokeLinejoin="round" />
            {Object.entries(map.kaltara).map(([key, path]) => (
              <path
                key={key}
                d={path}
                strokeWidth={0.9}
                strokeLinejoin="round"
                className={cn("stroke-land transition-[fill] duration-300", !region || region === key ? "fill-terracotta" : "fill-clay")}
              />
            ))}
            {NEIGHBOURS.map(([label, left, top]) => (
              <text key={label} x={left} y={top} textAnchor="middle" fontSize={12.5} className={cn("fill-ink-soft", left < 480 && "max-lg:hidden")}>
                {label}
              </text>
            ))}
            {SEAS.map(([label, left, top]) => (
              <text
                key={label}
                x={left}
                y={top}
                textAnchor="middle"
                fontSize={15}
                className="max-lg:hidden fill-tide font-(family-name:--font-headline) italic"
              >
                {label}
              </text>
            ))}
            {Object.entries(PLACES).map(
              ([
                key,
                {
                  at: [left, top],
                  label,
                },
              ]) =>
                key === "Kota Tarakan" ? (
                  <text key={key} x={left + 13} y={top + 4} fontSize={12.5} className="fill-ink font-semibold">
                    {label}
                  </text>
                ) : (
                  <text key={key} x={left} y={top} textAnchor="middle" fontSize={12.5} className="fill-white font-semibold">
                    {label}
                  </text>
                ),
            )}
          </g>
        </svg>
      </div>
      <div className={cn(wrap, "relative py-14 lg:pointer-events-none lg:flex lg:h-full lg:flex-col lg:py-20")}>
        <h2 className={act}>Kaltara</h2>
        <p role="status" className="mt-5 mb-8 min-h-[4.2em] max-w-[24ch] text-xl leading-snug sm:text-2xl">
          Pimpinan {name} melihat {sees}.
        </p>
        <div role="group" aria-label="Pilih satuan kerja" className="grid justify-items-start lg:pointer-events-auto lg:mt-auto lg:w-fit">
          {OFFICES.map((item, index) => (
            <button
              key={item.name}
              type="button"
              aria-pressed={index === office}
              onClick={() => setOffice(index)}
              className={cn(
                "min-h-12 cursor-pointer border-0 bg-transparent p-0 text-left text-lg transition-colors duration-200",
                index === office ? "font-semibold text-terracotta underline decoration-2 underline-offset-8" : "text-ink hover:text-terracotta",
              )}
            >
              {item.name}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

const APPS = [
  {
    name: "Menara",
    text: "Data pegawai diperbarui di sini, cukup satu kali.",
    mark: <Image src="/logos/menara_lg.svg" alt="Menara" width={143} height={48} className="h-12 w-auto" />,
  },
  {
    name: "Kinara",
    text: "Menerima nama, jabatan, dan unit kerja untuk pengelolaan kinerja.",
    mark: (
      <span className="flex items-center gap-2.5 text-navy">
        <KinaraMark className="h-11 w-11" />
        <span className="font-(family-name:--font-headline) text-[2rem] leading-none font-semibold">Kinara</span>
      </span>
    ),
  },
  {
    name: "Suaraku",
    text: "Menerima nama, unit kerja, dan nomor WhatsApp untuk tiket dan pemberitahuan.",
    mark: <Image src="/logos/suaraku.svg" alt="Suaraku" width={107} height={52} className="h-14 w-auto" />,
  },
];

function Sync() {
  return (
    <section>
      <div className={cn(wrap, "py-24 lg:py-32")}>
        <h2 className="max-w-[19ch] text-[clamp(2.5rem,6vw,5.5rem)] leading-[1.04]">Diubah sekali di Menara, sama di mana-mana.</h2>
        <ul className="relative mt-14 mb-0 grid list-none gap-10 p-0 lg:mt-20 lg:grid-cols-3 lg:gap-0">
          {APPS.map(({ name, text, mark }, index) => (
            <li key={name} className="relative m-0 pl-8 lg:pt-10 lg:pl-0">
              {/* Satu garis dari Menara, berakhir di aplikasi terakhir. */}
              {index < 2 && <span aria-hidden className="absolute top-0 -bottom-10 left-0 w-0.5 bg-dune lg:bottom-auto lg:h-0.5 lg:w-full" />}
              <span
                aria-hidden
                className={cn(
                  "absolute top-0 left-0 size-3 -translate-x-[5px] rounded-full bg-terracotta lg:translate-x-0 lg:-translate-y-[5px]",
                  !index && "ring-4 ring-dune",
                )}
              />
              <div className="flex h-14 items-center">{mark}</div>
              <p className="mt-5 mb-0 max-w-[30ch] text-lg lg:pr-6 leading-relaxed text-ink-soft">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Sungai bergerak di atas gambar diamnya, sehingga peramban tanpa WebGL tetap menampilkan pemandangannya. */
function Scenery({ ready, night }: { ready: boolean; night?: boolean }) {
  const still = `/landing/sungai-${night ? "malam" : "senja"}`;
  return (
    <>
      <picture>
        <source media="(max-aspect-ratio: 1/1)" srcSet={`${still}-tegak.webp`} />
        {/* Letak 30% pada layar tegak mengikuti geseran kamera di `river.tsx`. */}
        <img
          src={`${still}-lebar.webp`}
          alt=""
          loading={night ? "lazy" : "eager"}
          className="absolute inset-0 size-full object-cover portrait:object-[30%_50%]"
        />
      </picture>
      <Suspense>{ready && <River night={night} />}</Suspense>
    </>
  );
}

export function LandingPage() {
  const ready = useWebGL();

  return (
    <>
      <header className="on-dusk absolute inset-x-0 top-0 z-20 flex h-24 items-center justify-between px-5 sm:px-10">
        <Image src="/logos/menara_lg.svg" alt="Menara" width={107} height={36} className="h-9 w-auto" />
        <Button asChild variant="ghost" className="h-11 rounded-md px-5 text-base text-white hover:bg-white/15 hover:text-white">
          <Link href="/login">Masuk</Link>
        </Button>
      </header>
      <main>
        <section className="on-dusk relative flex h-dvh min-h-[38rem] flex-col items-center overflow-clip bg-espresso px-5 pt-[17dvh] text-center text-white">
          <Scenery ready={ready} />
          <h1 className="relative max-w-[17ch] text-[clamp(2.75rem,6.6vw,6.25rem)] leading-[1.03]">Rencanakan orangnya sebelum kursinya kosong.</h1>
          <p className="relative mt-6 mb-0 max-w-[46ch] text-lg leading-relaxed text-white sm:text-xl">
            Menara, Manajemen Terencana Kaltara. Sistem kepegawaian BPS Provinsi Kalimantan Utara.
          </p>
          <Button asChild className={cn(lamp, "relative mt-8")}>
            <Link href="/login">Masuk ke Menara</Link>
          </Button>
        </section>

        <section className={cn(wrap, "py-24 lg:py-32")}>
          <h2 className={act}>Manajemen</h2>
          <p className="mt-6 mb-0 max-w-[40ch] text-xl leading-snug text-ink-soft sm:text-2xl">
            Perjalanan setiap pegawai utuh di satu tempat, dari hari pertama sampai jenjang berikutnya.
          </p>
          <Career />
        </section>

        <section className="on-dusk bg-russet text-white">
          <div className={cn(wrap, "py-24")}>
            <h2 className={act}>Terencana</h2>
            <p className="mt-6 mb-0 max-w-[40ch] text-xl leading-snug text-glow sm:text-2xl">
              Kebutuhan dan ketersediaan pegawai diproyeksikan bertahun-tahun ke depan.
            </p>
            <Plan />
          </div>
        </section>

        <Province />

        <Sync />

        <section className={cn(wrap, "grid gap-x-16 gap-y-12 py-24 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:py-32")}>
          <h2 className="max-w-[12ch] text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.06]">Yang dikerjakan di Menara</h2>
          <dl className="m-0 grid gap-x-16 gap-y-10 sm:grid-cols-2">
            {MODULES.map(([name, text]) => (
              <div key={name}>
                <dt className="text-xl font-semibold">{name}</dt>
                <dd className="mt-1.5 ml-0 text-lg leading-snug text-ink-soft">{text}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <footer className="on-dusk relative flex h-dvh min-h-[34rem] flex-col items-center overflow-clip bg-midnight px-5 pt-[18dvh] text-center text-white">
        <Scenery ready={ready} night />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-midnight from-20% to-transparent" />
        <p className="relative m-0 max-w-[16ch] font-(family-name:--font-headline) text-[clamp(2.5rem,5.6vw,5.25rem)] leading-[1.05] font-light tracking-[-0.035em]">
          Setiap jendela ada orangnya.
        </p>
        <Button asChild className={cn(lamp, "relative mt-9")}>
          <Link href="/login">Masuk ke Menara</Link>
        </Button>
        <p className="relative mt-auto mb-0 flex w-full flex-wrap justify-between gap-x-10 gap-y-1 pb-7 text-left text-sm text-glow">
          <span>BPS Provinsi Kalimantan Utara</span>
          <span>Nama, jabatan, dan angka pada halaman ini adalah contoh.</span>
        </p>
      </footer>
    </>
  );
}
