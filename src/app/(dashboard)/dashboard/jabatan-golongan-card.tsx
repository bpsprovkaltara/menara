"use client";

import { AnimatePresence, motion } from "motion/react";
import { Card } from "@/presentation/components/ui/card";
import { useCountUp } from "@/presentation/hooks/use-count-up";
import { cn } from "@/presentation/lib/utils";
import { JENIS_JABATAN_LABELS } from "@/shared/constants";
import { swapContent } from "@/shared/lib/motion";
import { labelSingkatSatker } from "@/shared/utils/satker";
import type { SatkerAgregat } from "@/core/use-cases/dashboard/RingkasanStatistikSDM";
import {
  persen,
  susunGolongan,
  susunRumpun,
  type GolonganKelompok,
  type RumpunBaris,
} from "./dashboard-presenters";

/**
 * Dua jalur, dua hue; makin tinggi jenjang makin gelap. Kedua ramp lolos uji
 * ordinal (selisih lightness ≥ 0,06 dan ≥ 2:1 terhadap kartu putih).
 */
const JALUR_JENJANG = [
  {
    nama: "Keahlian",
    jenjang: [
      { kode: "Ahli Pertama", label: "Pertama", warna: "hsl(var(--data-blue-300))" },
      { kode: "Ahli Muda", label: "Muda", warna: "hsl(var(--data-blue-500))" },
      { kode: "Ahli Madya", label: "Madya", warna: "hsl(var(--data-blue-800))" },
      { kode: "Ahli Utama", label: "Utama", warna: "hsl(var(--data-blue-950))" },
    ],
  },
  {
    nama: "Keterampilan",
    jenjang: [
      { kode: "Pemula", label: "Pemula", warna: "hsl(173 36% 60%)" },
      { kode: "Terampil", label: "Terampil", warna: "hsl(173 48% 44%)" },
      { kode: "Mahir", label: "Mahir", warna: "hsl(173 55% 31%)" },
      { kode: "Penyelia", label: "Penyelia", warna: "hsl(173 60% 18%)" },
    ],
  },
];
const WARNA_JENJANG = new Map(
  JALUR_JENJANG.flatMap((j) => j.jenjang.map((x) => [x.kode, x.warna] as const)),
);
const WARNA_LAIN = "hsl(var(--border-strong))";

const STATUS = [
  ["PNS", "PNS"],
  ["PPPK", "PPPK"],
  ["CPNS", "CPNS"],
  ["PNS_TB", "Tugas belajar"],
  ["Tidak diisi", "Tidak diisi"],
] as const;

function RumpunChart({ baris }: { baris: RumpunBaris[] }) {
  const maks = Math.max(1, ...baris.map((b) => b.jumlah));
  const hadir = new Set(baris.flatMap((b) => b.jenjang.map((j) => j.nama)));
  return (
    <div className="min-w-0">
      <h3 className="text-sm font-semibold">Jabatan fungsional menurut jenjang</h3>
      <div className="mb-3 mt-1.5 space-y-0.5 text-xs text-content-secondary">
        {JALUR_JENJANG.map((jalur) => {
          const dipakai = jalur.jenjang.filter((j) => hadir.has(j.kode));
          return dipakai.length ? (
            <ul key={jalur.nama} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <li className="w-[4.75rem] font-medium text-content-primary">{jalur.nama}</li>
              {dipakai.map((j) => (
                <li key={j.kode} className="flex items-center gap-1.5">
                  <span aria-hidden className="h-3 w-2 rounded-[2px]" style={{ background: j.warna }} />
                  {j.label}
                </li>
              ))}
            </ul>
          ) : null;
        })}
      </div>
      <ul className="space-y-2.5">
        {baris.map((b) => (
          <li key={b.rumpun} className="grid grid-cols-[minmax(0,1fr)_1.75rem] items-center gap-x-2 gap-y-0.5">
            <span className="col-span-2 text-[13px] leading-snug">{b.rumpun}</span>
            <span
              role="img"
              aria-label={b.jenjang.map((j) => `${j.nama} ${j.jumlah}`).join(", ")}
              className="flex h-3.5 gap-0.5"
              style={{ width: `${(b.jumlah / maks) * 100}%` }}
            >
              {b.jenjang.map((j) => (
                <span
                  key={j.nama}
                  title={`${j.nama}: ${j.jumlah}`}
                  className="min-w-px basis-0 rounded-[1px] last:rounded-r"
                  style={{ flexGrow: j.jumlah, background: WARNA_JENJANG.get(j.nama) ?? WARNA_LAIN }}
                />
              ))}
            </span>
            <span className="text-right text-[13px] font-semibold leading-none tabular-nums">{b.jumlah}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TanggaGolongan({ kelompok, maks }: { kelompok: GolonganKelompok[]; maks: number }) {
  return (
    <ol className="mt-3.5 flex min-h-[230px] flex-1 gap-2 sm:gap-3.5">
      {kelompok.map((k) => (
        <li key={k.utama} className="flex min-w-16 flex-col" style={{ flex: `${k.ruang.length} 1 0` }}>
          <ul className="flex flex-1 gap-1">
            {k.ruang.map((r) => (
              <li key={r.sub} className="flex min-w-0 flex-1 flex-col items-center justify-end text-xs">
                <span className={cn("mb-0.5 tabular-nums", r.jumlah === maks && "font-bold")}>{r.jumlah}</span>
                <span
                  aria-hidden
                  className="w-full max-w-[34px] rounded-t"
                  style={{
                    // 42px = tinggi angka di atas dan huruf ruang di bawah kolom.
                    height: `calc((100% - 42px) * ${r.jumlah / maks})`,
                    background: r.jumlah === maks ? "hsl(var(--data-blue-800))" : "hsl(var(--data-blue-500))",
                  }}
                />
                <span className="mt-1 text-content-secondary">
                  <span className="sr-only">{k.utama}/</span>
                  {r.sub}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-1 whitespace-nowrap border-t border-border-strong pt-1 text-xs text-content-secondary">
            <span className="font-semibold text-content-primary">Gol. {k.utama}</span>{" "}
            <span className="tabular-nums">{k.jumlah}</span>
          </p>
        </li>
      ))}
    </ol>
  );
}

/** Kartu utama: siapa pegawainya menurut jabatan fungsional dan golongan. */
export function JabatanGolonganCard({
  agregat,
  satkerKey,
  namaSatker,
}: {
  agregat: SatkerAgregat;
  satkerKey: string;
  /** Null bila seluruh cakupan. */
  namaSatker: string | null;
}) {
  const perJabatan = new Map(agregat.perJenisJabatan.map((j) => [j.kode, j.jumlah]));
  const perStatus = new Map(agregat.perStatusKepegawaian.map((s) => [s.kode, s.jumlah]));
  const fungsional = perJabatan.get("FUNGSIONAL") ?? 0;
  const fungsionalTampil = useCountUp(fungsional);
  const rumpun = susunRumpun(agregat.rumpunJenjang, fungsional);
  const golongan = susunGolongan(agregat.golonganDetail, agregat.total);
  const lainnya = (["JPT", "ADMINISTRATOR", "PENGAWAS", "PELAKSANA"] as const).filter(
    (k) => perJabatan.get(k),
  );
  const status = STATUS.filter(([kode]) => kode !== "Tidak diisi" || perStatus.get(kode));

  return (
    <Card variant="surface" className="p-4 sm:px-6 sm:py-5" role="region" aria-labelledby="dash-jabatan">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <p className="text-5xl font-semibold leading-none tracking-tight tabular-nums sm:text-6xl">
          {fungsionalTampil}
        </p>
        <div className="min-w-0 flex-1 basis-52">
          <h2 id="dash-jabatan" className="text-lg font-semibold leading-tight">
            pejabat fungsional
          </h2>
          <p className="mt-0.5 text-sm text-content-secondary">
            dari {agregat.total} pegawai aktif
            {namaSatker ? ` di ${labelSingkatSatker(namaSatker)}` : ""}.
            {rumpun.length > 0 && ` ${rumpun[0].rumpun} terbanyak, ${persen(rumpun[0].jumlah, fungsional)}%.`}
          </p>
        </div>
        <dl className="flex w-full justify-between gap-4 sm:w-auto sm:self-start">
          {status.map(([kode, label]) => (
            <div key={kode}>
              <dt className="whitespace-nowrap text-xs text-content-secondary">{label}</dt>
              <dd className="font-semibold tabular-nums">{perStatus.get(kode) ?? 0}</dd>
            </div>
          ))}
        </dl>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={satkerKey}
          variants={swapContent}
          initial="initial"
          animate="animate"
          exit="exit"
          className="mt-5 grid gap-6 border-t border-border-subtle pt-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]"
        >
          <div className="min-w-0">
            {rumpun.length > 0 ? (
              <RumpunChart baris={rumpun} />
            ) : (
              <p className="text-sm text-content-secondary">Belum ada pejabat fungsional di cakupan ini.</p>
            )}
            {lainnya.length > 0 && (
              <p className="mt-4 text-xs text-content-secondary">
                Jabatan lain:{" "}
                {lainnya.map((k) => `${JENIS_JABATAN_LABELS[k]} ${perJabatan.get(k)}`).join(", ")}
              </p>
            )}
          </div>
          <div className="flex min-w-0 flex-col border-border-subtle max-md:border-t max-md:pt-4 md:border-l md:pl-6">
            <h3 className="text-sm font-semibold">Golongan ruang</h3>
            {golongan.kelompok.length > 0 ? (
              <>
                {golongan.diLuar > 0 && (
                  <p className="mt-0.5 text-xs text-content-secondary">
                    {golongan.diLuar} pegawai di luar golongan I–IV, misalnya PPPK, tidak ikut.
                  </p>
                )}
                <TanggaGolongan kelompok={golongan.kelompok} maks={golongan.maks} />
              </>
            ) : (
              <p className="mt-1 text-sm text-content-secondary">Belum ada data golongan I–IV di cakupan ini.</p>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </Card>
  );
}
