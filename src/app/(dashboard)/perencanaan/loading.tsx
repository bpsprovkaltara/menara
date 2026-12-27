import { Card } from "@/presentation/components/ui/card";
import { Skeleton } from "@/presentation/components/ui/skeleton";

/**
 * Skeleton lokal, bukan `PageSkeleton`: varian `cards` menggambar grid dua kartu
 * dan deret `KpiCard` yang tidak ada di halaman ini, dan tidak punya baris chip
 * tahun yang justru selalu tampil di sini. Bentuknya mengikuti layout nyata —
 * kartu ListToolbar (chip tahun + aksi), InsightBand (angka + kalimat + satu deret chip
 * chip kebocoran, dengan batang kursi kebutuhan di kolom kanan), dua grafik,
 * lalu kartu tabel tanpa header —
 * supaya tidak melompat saat data selesai dimuat.
 */
export default function PerencanaanLoading() {
  return (
    <div className="space-y-6">
      <Card variant="surface" className="space-y-3 p-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-4 w-28" />
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-8 w-16 rounded-md" />
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Skeleton className="h-8 w-36 rounded-md" />
          <Skeleton className="h-8 w-28 rounded-md" />
        </div>
      </Card>

      {/* InsightBand: kicker + persen + kalimat takeaway, lalu satu deret chip
          chip kebocoran; kolom aside berisi batang kursi kebutuhan. */}
      <div className="flex flex-col gap-6 rounded-2xl border border-border-subtle bg-surface-raised p-6 shadow-elevation-1 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div className="min-w-0 flex-1">
          <Skeleton className="h-3 w-56" />
          <Skeleton className="mt-2 h-12 w-28" />
          <Skeleton className="mt-3 h-4 w-full max-w-md" />
          {/* Satu deret: chip komposisi, pemisah, lalu chip kebocoran. */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-7 w-28 rounded-full" />
            ))}
            <span className="mx-1 h-5 w-px bg-border-subtle" aria-hidden />
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-7 w-32 rounded-full" />
            ))}
          </div>
        </div>
        <Skeleton className="h-44 w-full rounded-xl sm:w-80" />
      </div>

      {/* Dua grafik: air terjun alur pegawai dan selisih per satker. */}
      <div className="grid gap-4 lg:grid-cols-5">
        <Skeleton className="h-80 rounded-2xl lg:col-span-3" />
        <Skeleton className="h-80 rounded-2xl lg:col-span-2" />
      </div>

      {/* Kartu tabel tanpa header: breakdown per satuan kerja ada di barisnya. */}
      <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface-raised shadow-elevation-1">
        <div className="flex gap-4 border-b border-border-subtle bg-surface-sunken px-6 py-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-4 flex-1" />
          ))}
        </div>
        <div className="divide-y divide-border-subtle">
          {Array.from({ length: 6 }).map((_, r) => (
            <div key={r} className="flex gap-4 px-6 py-4">
              {[0, 1, 2, 3, 4].map((c) => (
                <Skeleton key={c} className="h-4 flex-1" />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
