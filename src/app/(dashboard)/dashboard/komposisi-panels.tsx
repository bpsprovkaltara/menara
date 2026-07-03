"use client";

import { SectionCard } from "@/components/ui/section-card";
import { ColumnChart } from "@/components/charts/column-chart";
import { PyramidChart } from "@/components/charts/pyramid-chart";
import { FungsionalTreemap } from "@/components/charts/fungsional-treemap";
import { JENIS_JABATAN_LABELS } from "@/shared/constants";
import type { SatkerAgregat } from "@/core/use-cases/dashboard/RingkasanStatistikSDM";

/**
 * "Seperti apa strukturnya?" — komposisi dari slice `agregat` (total Kaltara
 * atau satker terpilih, di-lift dari dashboard-client.tsx). Kelompok Usia +
 * Jenis Kelamin digabung jadi population pyramid (hemat 1 kartu); Jenis
 * Jabatan diganti treemap Rumpun → Jenjang (rumpun jabatan tak ada di skema,
 * diparse dari prefix `Pegawai.jabatan` — lihat shared/utils/jabatan.ts).
 * Status Kepegawaian pindah ke hero.
 */
export function KomposisiPanels({ agregat }: { agregat: SatkerAgregat }) {
  const golonganData = agregat.perGolongan.map((g) => ({
    kode: g.kode,
    label: g.kode,
    jumlah: g.jumlah,
  }));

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
          {golonganData.every((g) => g.jumlah === 0) ? (
            <p className="text-sm text-content-tertiary">Tidak ada data.</p>
          ) : (
            <ColumnChart data={golonganData} />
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
            <FungsionalTreemap data={agregat.rumpunJenjang} />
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
