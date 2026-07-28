"use client";

import { AnimatePresence, motion } from "motion/react";
import { SectionCard } from "@/components/ui/section-card";
import { GolonganStackedChart } from "@/components/charts/golongan-stacked-chart";
import { PyramidChart } from "@/components/charts/pyramid-chart";
import { FungsionalRincian } from "@/components/charts/fungsional-rincian";
import {
  NonFungsionalChart,
  hasNonFungsionalData,
} from "@/components/charts/non-fungsional-chart";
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

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div>
          <SectionCard title="Komposisi Golongan">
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
        <div>
          <SectionCard title="Piramida Usia">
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
              {agregat.rumpunJenjang.length === 0 ? (
                <p className="text-sm text-content-tertiary">
                  Belum ada data jabatan fungsional untuk {cakupan}.
                </p>
              ) : (
                <FungsionalRincian data={agregat.rumpunJenjang} />
              )}
              {showNonFungsional && (
                <div className="mt-4 border-t border-border-default pt-4">
                  <p className="mb-2 text-xs font-semibold text-content-secondary">
                    Non-fungsional
                  </p>
                  <NonFungsionalChart data={agregat.perJenisJabatan} />
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </SectionCard>
      </div>
    </div>
  );
}
