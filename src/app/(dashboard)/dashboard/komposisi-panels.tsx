"use client";

import { SectionCard } from "@/components/ui/section-card";
import { GolonganStackedChart } from "@/components/charts/golongan-stacked-chart";
import { PyramidChart } from "@/components/charts/pyramid-chart";
import { FungsionalRincian } from "@/components/charts/fungsional-rincian";
import { JENIS_JABATAN_LABELS } from "@/shared/constants";
import type { SatkerAgregat } from "@/core/use-cases/dashboard/RingkasanStatistikSDM";

/**
 * "Seperti apa strukturnya?" — komposisi dari slice `agregat` (total Kaltara
 * atau satker terpilih, di-lift dari dashboard-client.tsx). Kelompok Usia +
 * Jenis Kelamin digabung jadi population pyramid (hemat 1 kartu); Jenis
 * Jabatan diganti rincian Rumpun → Jenjang (rumpun jabatan tak ada di skema,
 * diparse dari prefix `Pegawai.jabatan` — lihat shared/utils/jabatan.ts).
 * Status Kepegawaian pindah ke hero.
 */
export function KomposisiPanels({ agregat }: { agregat: SatkerAgregat }) {
  const nonFungsional = agregat.perJenisJabatan
    .filter((j) => j.kode !== "FUNGSIONAL" && j.jumlah > 0)
    .map(
      (j) =>
        `${JENIS_JABATAN_LABELS[j.kode as keyof typeof JENIS_JABATAN_LABELS] ?? j.kode} ${j.jumlah}`
    );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard title="Komposisi Golongan">
          {agregat.golonganDetail.length === 0 ? (
            <p className="text-sm text-content-tertiary">Tidak ada data.</p>
          ) : (
            <GolonganStackedChart data={agregat.golonganDetail} />
          )}
        </SectionCard>
        <SectionCard title="Piramida Usia">
          {agregat.perUsiaGender.every((u) => u.lk === 0 && u.pr === 0) ? (
            <p className="text-sm text-content-tertiary">Tidak ada data.</p>
          ) : (
            <PyramidChart data={agregat.perUsiaGender} />
          )}
        </SectionCard>
      </div>

      <SectionCard title="Rincian Jabatan Fungsional">
        {agregat.rumpunJenjang.length === 0 ? (
          <p className="text-sm text-content-tertiary">Tidak ada data.</p>
        ) : (
          <>
            <FungsionalRincian data={agregat.rumpunJenjang} />
            {nonFungsional.length > 0 && (
              <p className="mt-3 text-xs text-content-tertiary">
                Non-fungsional: {nonFungsional.join(" · ")}
              </p>
            )}
          </>
        )}
      </SectionCard>
    </div>
  );
}
