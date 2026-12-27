import type { RankingBaris } from "@/core/use-cases/kelayakan/RankingKelayakan";
import { cn } from "@/presentation/lib/utils";

/** Inisial dua huruf dari nama (gelar setelah koma diabaikan). */
export function inisial(nama: string): string {
  const inti = nama.split(",")[0] ?? nama;
  const kata = inti.trim().split(/\s+/).filter(Boolean);
  const huruf = (kata.length > 1 ? [kata[0], kata[kata.length - 1]] : kata.slice(0, 1))
    .map((k) => k?.[0] ?? "")
    .join("");
  return huruf.toUpperCase() || "?";
}

/** Urutan tampil podium: peringkat 2 di kiri, 1 di tengah, 3 di kanan. */
export function urutanPodium<T extends { rank: number }>(top3: T[]): T[] {
  const per = (r: number) => top3.find((b) => b.rank === r);
  return [per(2), per(1), per(3)].filter((b): b is T => b !== undefined);
}

const GAYA: Record<number, { avatar: string; blok: string; tinggi: string }> = {
  1: {
    avatar: "bg-brand-accent text-brand-accent-fg",
    blok: "border-brand-accent/50 bg-brand-accent/15",
    tinggi: "h-24",
  },
  2: {
    avatar: "bg-brand-primary text-[hsl(var(--primary-foreground))]",
    blok: "border-brand-primary/25 bg-brand-primary/10",
    tinggi: "h-16",
  },
  3: {
    avatar: "bg-[hsl(var(--warm-800))] text-[hsl(var(--warm-fg))]",
    blok: "border-[hsl(var(--warm-800))]/25 bg-[hsl(var(--warm-800))]/10",
    tinggi: "h-12",
  },
};

/**
 * Podium tiga skor tertinggi di slot `aside` InsightBand Mutasi: tiga
 * panggung berdiri (2 – 1 – 3), lingkar inisial di atas, nama dan unit,
 * lalu blok bernomor dengan skornya. Server Component murni CSS.
 */
export function Podium({ baris }: { baris: RankingBaris[] }) {
  const top3 = baris.filter((b) => b.rank <= 3).slice(0, 3);
  if (top3.length === 0) return null;

  return (
    <div className="w-full sm:w-80">
      <ol
        className="grid w-full list-none grid-cols-3 items-end gap-2 p-0 [&>li]:m-0"
        aria-label="Tiga skor tertinggi"
      >
        {urutanPodium(top3).map((b) => {
          const gaya = GAYA[b.rank] ?? GAYA[3]!;
          return (
            <li key={b.pegawaiId} className="flex min-w-0 flex-col items-center text-center">
              <span
                className={cn(
                  "flex items-center justify-center rounded-full font-semibold ring-4 ring-[hsl(var(--surface-raised))]",
                  b.rank === 1 ? "h-12 w-12 text-sm" : "h-10 w-10 text-xs",
                  gaya.avatar
                )}
                aria-hidden
              >
                {inisial(b.namaLengkap)}
              </span>
              <p className="mt-1.5 w-full truncate text-xs font-medium text-content-primary" title={b.namaLengkap}>
                {b.namaLengkap}
              </p>
              <p className="w-full truncate text-[11px] text-content-tertiary" title={b.unitKerja}>
                {b.unitKerja}
              </p>
              <div
                className={cn(
                  "mt-2 flex w-full flex-col items-center justify-start rounded-t-lg border border-b-0 pt-1.5",
                  gaya.tinggi,
                  gaya.blok
                )}
              >
                <span className="font-display text-lg font-semibold leading-none text-content-primary">
                  {b.totalPoin}
                </span>
                <span className="mt-1 text-[10px] font-medium uppercase tracking-wide text-content-tertiary">
                  #{b.rank}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
      {/* Lantai podium: menutup blok supaya tidak terbaca terpotong. */}
      <div className="h-1.5 w-full rounded-full bg-border-strong" aria-hidden />
    </div>
  );
}
