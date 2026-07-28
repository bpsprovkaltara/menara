import { Skeleton, cn } from "@bpsprovkaltara/design-system";

/**
 * Skeleton generik untuk loading.tsx tiap grup route. Tiga varian mengikuti
 * bentuk halaman yang ada di codebase — bukan spinner generik:
 * - `table`: PageHeader + toolbar filter + tabel + pagination (mis. /pegawai, /kepala/*)
 * - `cards`: PageHeader + InsightBand + grid section card + tabel (mis. /kenaikan-pangkat, /perencanaan)
 * - `detail`: hero band + kartu ringkasan + daftar aktivitas (mis. /dashboard)
 */

function HeaderSkeleton() {
  return (
    <div className="flex flex-col gap-3 border-b border-border pb-4 md:flex-row md:items-end md:justify-between">
      <div className="space-y-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-72" />
      </div>
      <Skeleton className="h-9 w-32 shrink-0 rounded-md" />
    </div>
  );
}

function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border-subtle">
      <div className="flex gap-4 border-b border-border-subtle bg-surface-sunken px-4 py-3">
        {Array.from({ length: cols }).map((_, i) => (
          <Skeleton key={i} className="h-4 flex-1" />
        ))}
      </div>
      <div className="divide-y divide-border-subtle">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="flex gap-4 px-4 py-3.5">
            {Array.from({ length: cols }).map((_, c) => (
              <Skeleton key={c} className="h-4 flex-1" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function InsightBandSkeleton() {
  return (
    <div className="rounded-2xl border border-border-subtle bg-surface-raised p-6 shadow-elevation-1 sm:p-8">
      <Skeleton className="h-3 w-40" />
      <Skeleton className="mt-3 h-10 w-24" />
      <Skeleton className="mt-3 h-4 w-full max-w-md" />
      <div className="mt-5 flex flex-wrap gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-24 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

function CardBlockSkeleton() {
  return (
    <div className="rounded-2xl border border-border-subtle bg-surface-raised p-5 shadow-elevation-1">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="mt-2 h-3 w-48" />
      <Skeleton className="mt-4 h-40 w-full" />
    </div>
  );
}

function StatCardsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-border-subtle p-5 shadow-elevation-1">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="mt-2 h-7 w-14" />
          <Skeleton className="mt-2 h-3 w-24" />
        </div>
      ))}
    </div>
  );
}

type Variant = "table" | "cards" | "detail";

export function PageSkeleton({
  variant,
  className,
}: {
  variant: Variant;
  className?: string;
}) {
  if (variant === "table") {
    return (
      <div className={cn("space-y-6", className)}>
        <HeaderSkeleton />
        {/* Bentuknya mengikuti PageFilterBar (kartu + grid berlabel), bukan deretan
            pil — kalau berbeda, layout melompat saat data selesai dimuat. */}
        <div className="rounded-2xl border border-border-subtle bg-surface-raised p-4 shadow-elevation-1">
          <div className="grid gap-4 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="space-y-2.5">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-10 w-full rounded-md" />
              </div>
            ))}
          </div>
        </div>
        <TableSkeleton rows={8} cols={6} />
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-8 w-24 rounded-md" />
        </div>
      </div>
    );
  }

  if (variant === "cards") {
    return (
      <div className={cn("space-y-6", className)}>
        <HeaderSkeleton />
        <InsightBandSkeleton />
        <div className="grid gap-4 lg:grid-cols-2">
          <CardBlockSkeleton />
          <CardBlockSkeleton />
        </div>
        <StatCardsSkeleton />
        <TableSkeleton rows={6} cols={6} />
      </div>
    );
  }

  // detail — hero band ala DashboardHero + kartu ringkasan + daftar aktivitas.
  return (
    <div className={cn("space-y-8", className)}>
      <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface-raised p-6 shadow-elevation-2 sm:p-8">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-2 h-8 w-56" />
        <div className="mt-5 flex flex-wrap gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-24 rounded-full" />
          ))}
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-10">
          <Skeleton className="h-32 w-32 shrink-0 rounded-full" />
          <div className="space-y-3">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>
      </div>
      <StatCardsSkeleton count={4} />
      <div className="space-y-3">
        <Skeleton className="h-4 w-40" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-3 rounded-xl border border-border-subtle p-4"
          >
            <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-1/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
