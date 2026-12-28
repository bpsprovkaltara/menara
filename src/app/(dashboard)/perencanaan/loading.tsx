import { Card } from "@/presentation/components/ui/card";
import { Skeleton } from "@/presentation/components/ui/skeleton";

/**
 * Skeleton lokal, bukan `PageSkeleton`: varian `cards` menggambar grid dua kartu
 * dan deret `KpiCard` yang tidak ada di halaman ini, dan tidak punya baris chip
 * tahun yang justru selalu tampil di sini. Bentuknya mengikuti layout nyata —
 * ListToolbar rapat satu baris, lalu InsightBand (angka + kalimat + chip
 * kebocoran + batang kursi kebutuhan) berdampingan dengan panel grafik bertab,
 * lalu kartu tabel tanpa header —
 * supaya tidak melompat saat data selesai dimuat.
 */
export default function PerencanaanLoading() {
  return (
    <div className="space-y-6">
      {/* ListToolbar rapat: chip tahun, ringkasan, dan aksi dalam satu baris. */}
      <Card variant="surface" className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5 sm:px-5">
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-28" />
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-8 w-16 rounded-md" />
          ))}
        </div>
        <Skeleton className="h-3 w-40" />
        <Skeleton className="ml-auto h-8 w-28 rounded-md" />
      </Card>

      {/* Kartu pembuka (kiri) dan panel grafik bertab (kanan) dalam satu baris. */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-5 rounded-2xl border border-border-subtle bg-surface-raised p-5 shadow-elevation-1 sm:p-6 lg:col-span-5">
          <div>
            <Skeleton className="h-3 w-48" />
            <Skeleton className="mt-2 h-12 w-28" />
            <Skeleton className="mt-3 h-4 w-full max-w-md" />
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {[0, 1].map((i) => (
                <Skeleton key={i} className="h-7 w-32 rounded-full" />
              ))}
            </div>
          </div>
          <Skeleton className="h-36 w-full rounded-xl" />
        </div>
        <Skeleton className="h-96 rounded-2xl lg:col-span-7" />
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
