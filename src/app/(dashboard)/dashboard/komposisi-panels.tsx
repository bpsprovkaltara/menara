"use client";

import { useMemo } from "react";
import { AnimatePresence, motion } from "motion/react";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { GolonganStackedChart } from "@/presentation/components/charts/golongan-stacked-chart";
import { PyramidChart } from "@/presentation/components/charts/pyramid-chart";
import { FungsionalRincian } from "@/presentation/components/charts/fungsional-rincian";
import {
  NonFungsionalChart,
  hasNonFungsionalData,
} from "@/presentation/components/charts/non-fungsional-chart";
import { normalisasiRumpun } from "@/shared/utils/jabatan";
import {
  swapContent,
} from "@/shared/lib/motion";
import type { SatkerAgregat } from "@/core/use-cases/dashboard/RingkasanStatistikSDM";

/**
 * "Seperti apa strukturnya?" — komposisi dari slice `agregat` (total Kaltara
 * atau satker terpilih, di-lift dari dashboard-client.tsx). Kelompok Usia +
 * Jenis Kelamin digabung jadi population pyramid (hemat 1 kartu); Jenis
 * Jabatan diganti rincian Rumpun → Jenjang (rumpun jabatan tak ada di skema,
 * diparse dari prefix `Pegawai.jabatan` — lihat shared/utils/jabatan.ts),
 * dengan bar non-fungsional di bawahnya. Status Kepegawaian pindah ke hero.
 */
export function KomposisiPanels({
  agregat,
  satkerKey,
}: {
  agregat: SatkerAgregat;
  /** Key slice satker — memicu morph chart saat filter berubah. */
  satkerKey: string;
}) {
  const showNonFungsional = hasNonFungsionalData(agregat.perJenisJabatan);
  const cakupan = satkerKey === "kaltara" ? "seluruh Kalimantan Utara" : "cakupan terpilih";

  // Skala bersama: total group terbesar (rumpun fungsional atau non-fungsional)
  // → panjang bar comparable lintas kategori. Normalisasi rumpun dulu supaya
  // "Penugasan Pranata Keuangan" dan "Pranata Keuangan" terhitung satu.
  const skalaMax = useMemo(() => {
    const rumpunTotals = new Map<string, number>();
    for (const r of agregat.rumpunJenjang) {
      const norm = normalisasiRumpun(r.rumpun);
      rumpunTotals.set(norm, (rumpunTotals.get(norm) ?? 0) + r.jumlah);
    }
    const nonFungTotal = agregat.perJenisJabatan
      .filter((j) => j.kode !== "FUNGSIONAL")
      .reduce((a, j) => a + j.jumlah, 0);
    return Math.max(1, ...rumpunTotals.values(), nonFungTotal);
  }, [agregat]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="h-full">
          <SectionCard title="Komposisi Golongan" className="h-full">
            <AnimatePresence mode="wait">
              <motion.div
                key={satkerKey}
                variants={swapContent}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                {agregat.golonganDetail.length === 0 ? (
                  <p className="text-sm text-content-tertiary">
                    Belum ada data golongan untuk {cakupan}.
                  </p>
                ) : (
                  <GolonganStackedChart data={agregat.golonganDetail} />
                )}
              </motion.div>
            </AnimatePresence>
          </SectionCard>
        </div>
        <div className="h-full">
          <SectionCard title="Piramida Usia" className="h-full">
            <AnimatePresence mode="wait">
              <motion.div
                key={satkerKey}
                variants={swapContent}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                {agregat.perUsiaGender.every((u) => u.lk === 0 && u.pr === 0) ? (
                  <p className="text-sm text-content-tertiary">
                    Belum ada data usia dan jenis kelamin untuk {cakupan}.
                  </p>
                ) : (
                  <PyramidChart data={agregat.perUsiaGender} />
                )}
              </motion.div>
            </AnimatePresence>
          </SectionCard>
        </div>
      </div>

      <div>
        <SectionCard title="Rincian Jabatan Fungsional">
          <AnimatePresence mode="wait">
            <motion.div
              key={satkerKey}
              variants={swapContent}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <FungsionalRincian data={agregat.rumpunJenjang} skalaMax={skalaMax} />
              {showNonFungsional && (
                <div className="mt-4 border-t border-border-default pt-4">
                  <p className="mb-2 text-xs font-semibold text-content-secondary">
                    Non-fungsional
                  </p>
                  <NonFungsionalChart data={agregat.perJenisJabatan} skalaMax={skalaMax} />
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </SectionCard>
      </div>
    </div>
  );
}
