"use client";

import { AnimatePresence, motion } from "motion/react";
import { Card } from "@/presentation/components/ui/card";
import { cn } from "@/presentation/lib/utils";
import { swapContent } from "@/shared/lib/motion";
import type { SatkerAgregat } from "@/core/use-cases/dashboard/RingkasanStatistikSDM";
import { susunPiramida } from "./dashboard-presenters";

/** Satu figur orang dalam petak 12,5 × 24 (10 unit figur + 2,5 unit jarak). */
const FIGUR = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12.5 24" preserveAspectRatio="none"><path d="M5 0a3 3 0 1 1 0 6a3 3 0 1 1 0-6ZM2.6 7h4.8A2.6 2.6 0 0 1 10 9.6V15.5a1 1 0 0 1-1 1H8V23a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V16.5H1a1 1 0 0 1-1-1V9.6A2.6 2.6 0 0 1 2.6 7Z"/></svg>`,
)}")`;

const WARNA = { lk: "hsl(var(--data-blue-800))", pr: "hsl(var(--chart-3))" };

/**
 * Deret figur sebagai mask CSS berulang di atas satu batang warna: lebarnya
 * persen, jadi mengikuti kartu tanpa mengukur piksel, dan angka pecahan
 * memotong figur terakhir.
 */
function Deret({
  jumlah,
  skala,
  perFigur,
  sisi,
}: {
  jumlah: number;
  skala: number;
  perFigur: number;
  sisi: "lk" | "pr";
}) {
  return (
    <div className={cn("flex min-w-0 items-center gap-1.5", sisi === "lk" && "flex-row-reverse")}>
      {jumlah > 0 && (
        <span
          className="max-h-[30px] shrink-0"
          style={{
            // 30px disisihkan untuk angka di ujung deret terpanjang.
            width: `calc((100% - 30px) * ${jumlah / skala})`,
            aspectRatio: `${jumlah / perFigur} / 2.6`,
            background: WARNA[sisi],
            maskImage: FIGUR,
            maskSize: `${(100 * perFigur) / jumlah}% 100%`,
            maskRepeat: "repeat-x",
            transform: sisi === "lk" ? "scaleX(-1)" : undefined,
          }}
        />
      )}
      <span className="text-[13px] font-semibold tabular-nums">{jumlah}</span>
    </div>
  );
}

export function UsiaCard({ agregat, satkerKey }: { agregat: SatkerAgregat; satkerKey: string }) {
  const data = agregat.perUsiaGender;
  const p = susunPiramida(data, agregat.total);

  return (
    <Card variant="surface" className="flex flex-col p-4 sm:px-6 sm:py-5" role="region" aria-labelledby="dash-usia">
      <h2 id="dash-usia" className="text-[15px] font-semibold">
        Usia dan jenis kelamin
      </h2>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={satkerKey}
          variants={swapContent}
          initial="initial"
          animate="animate"
          exit="exit"
          className="flex flex-1 flex-col"
        >
          {!p.terbanyak ? (
            <p className="mt-1 text-sm text-content-secondary">
              Belum ada data usia dan jenis kelamin di cakupan ini.
            </p>
          ) : (
            <>
              <p className="mt-0.5 text-[13px] text-content-secondary">
                Terbanyak {p.terbanyak.kelompok} tahun, {p.terbanyak.persen}%.{" "}
                {p.perFigur === 1 ? "Satu figur, satu pegawai." : `Satu figur, ${p.perFigur} pegawai.`}
              </p>
              <div className="mb-1.5 mt-4 flex justify-between text-[13px]">
                <span className="flex items-center gap-1.5">
                  <span aria-hidden className="h-3 w-2 rounded-[2px]" style={{ background: WARNA.lk }} />
                  Laki-laki <b className="font-semibold tabular-nums">{p.lk}</b>
                </span>
                <span className="flex items-center gap-1.5">
                  Perempuan <b className="font-semibold tabular-nums">{p.pr}</b>
                  <span aria-hidden className="h-3 w-2 rounded-[2px]" style={{ background: WARNA.pr }} />
                </span>
              </div>
              <div
                role="img"
                aria-label={`Piramida usia. ${data
                  .map((d) => `${d.kelompok} tahun: laki-laki ${d.lk}, perempuan ${d.pr}`)
                  .join("; ")}.`}
                className="grid min-h-[312px] flex-1 auto-rows-fr"
              >
                {[...data].reverse().map((d, i) => (
                  <div
                    key={d.kelompok}
                    className={cn(
                      "grid grid-cols-[minmax(0,1fr)_54px_minmax(0,1fr)] items-center rounded-lg",
                      i === 0 && p.jelangPensiun > 0 && "bg-[hsl(var(--amber-100))]",
                    )}
                  >
                    <Deret jumlah={d.lk} skala={p.skala} perFigur={p.perFigur} sisi="lk" />
                    <span className="text-center text-[13px] font-medium tabular-nums">{d.kelompok}</span>
                    <Deret jumlah={d.pr} skala={p.skala} perFigur={p.perFigur} sisi="pr" />
                  </div>
                ))}
              </div>
              <div className="mt-2.5 space-y-0.5 text-xs text-content-secondary">
                {p.jelangPensiun > 0 && (
                  <p className="flex items-center gap-1.5">
                    <span aria-hidden className="size-3 shrink-0 rounded-[3px] bg-[hsl(var(--amber-200))]" />
                    {p.jelangPensiun} pegawai berusia 56 tahun ke atas, mendekati masa pensiun.
                  </p>
                )}
                {p.tidakTergambar > 0 && (
                  <p>{p.tidakTergambar} pegawai tanpa tanggal lahir atau jenis kelamin tidak tergambar.</p>
                )}
              </div>
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </Card>
  );
}
