import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { BlokKursi, RantaiLuruh } from "./abk-presenters";

/**
 * `KebocoranChips` — kebocoran non-nol (tugas belajar, status belum lengkap,
 * belum terpetakan, konflik), tiap chip tautan ke Peta Jabatan yang sudah
 * terfilter. Duduk di deret chip `InsightBand` lewat slot `chipsExtra`, bukan
 * di kolom `aside`: dengan hanya dua sampai empat chip, kolom kanan menyisakan
 * lubang selebar setengah kartu antara kalimat takeaway dan chip. Satu baris
 * chip menutup lubang itu tanpa memindahkan apa pun keluar hero.
 *
 * Pemisah vertikal tipis membedakannya dari chip komposisi: yang kiri angka
 * statis, yang kanan tautan. Bentuk yang berbeda (bergaris, ada chevron)
 * memikul afordansi kliknya. Bila semua kebocoran nol, komponen tidak merender
 * apa pun — termasuk pemisahnya.
 *
 * Persen pemenuhan dan komposisi kebutuhan dibawa `InsightBand` sendiri lewat
 * `value` dan `chips`. Server Component — tanpa motion, dibuat di `page.tsx`
 * dan dilewatkan sebagai prop.
 */

function drillHref(status: RantaiLuruh["status"], tahun: number | null): string {
  const params = new URLSearchParams({ status });
  if (tahun != null) params.set("tahun", String(tahun));
  return `/perencanaan/peta-jabatan?${params.toString()}`;
}

function LuruhChip({ luruh, tahun }: { luruh: RantaiLuruh; tahun: number | null }) {
  return (
    <Link
      href={drillHref(luruh.status, tahun)}
      className="group inline-flex items-center gap-1.5 rounded-full border border-border-subtle px-3 py-1 text-xs font-medium transition-colors hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <span className="text-content-secondary">{luruh.label}</span>
      <span className="font-semibold tabular-nums text-content-primary">
        {luruh.nilai}
      </span>
      <ChevronRight className="h-3.5 w-3.5 text-content-tertiary transition-colors group-hover:text-content-secondary" />
    </Link>
  );
}

export function KebocoranChips({
  luruh,
  tahun,
  pemisah = true,
}: {
  luruh: RantaiLuruh[];
  tahun: number | null;
  /** Garis tipis pemisah dari chip angka di kirinya; matikan bila tidak ada chip angka. */
  pemisah?: boolean;
}) {
  const kebocoran = luruh.filter((l) => l.nilai > 0);
  if (kebocoran.length === 0) return null;

  return (
    <>
      {pemisah && <span className="mx-1 w-px self-stretch bg-border-subtle" aria-hidden />}
      {kebocoran.map((l) => (
        <LuruhChip key={l.status} luruh={l} tahun={tahun} />
      ))}
    </>
  );
}

/** Isi blok: navy pekat, navy pudar, coral, dan arsir amber untuk kursi kosong. */
const GAYA_BLOK: Record<BlokKursi["kode"], { blok: string; teks: string; swatch: string }> = {
  terpetakan: { blok: "bg-chart-1", teks: "text-[hsl(var(--primary-foreground))]", swatch: "bg-chart-1" },
  belum: { blok: "bg-[hsl(var(--navy-300))]", teks: "text-content-primary", swatch: "bg-[hsl(var(--navy-300))]" },
  konflik: { blok: "bg-chart-4", teks: "text-content-primary", swatch: "bg-chart-4" },
  kurang: {
    blok: "bg-[repeating-linear-gradient(135deg,hsl(var(--amber-100))_0_6px,hsl(var(--amber-200))_6px_12px)] ring-1 ring-inset ring-[hsl(var(--amber-300))]",
    teks: "text-content-primary",
    swatch: "bg-[hsl(var(--amber-200))] ring-1 ring-inset ring-[hsl(var(--amber-300))]",
  },
};

/** Blok sesempit ini tidak diberi label persen (tetap ada di legenda dan aria). */
const PERSEN_MIN_LABEL = 12;

/**
 * `KomposisiKursi` — batang tersegmen tinggi di slot `aside` InsightBand:
 * seluruh kursi kebutuhan (atau seluruh pegawai tersedia bila lebih banyak)
 * dibagi menjadi terisi formasi, belum terpetakan, konflik, dan kursi kosong
 * berarsir. Porsi tercetak di blok yang cukup lebar; legenda menyebut nama
 * dan jumlah. Server Component murni CSS.
 */
export function KomposisiKursi({ blok, kebutuhan }: { blok: BlokKursi[]; kebutuhan: number }) {
  const aria = blok.map((b) => `${b.label} ${b.jumlah} (${b.persen}%)`).join(", ");
  return (
    <figure className="w-full rounded-xl bg-surface-sunken/70 p-4 @2xl:w-80">
      <figcaption className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium text-content-secondary">Kursi kebutuhan</span>
        <span className="tabular-nums text-content-tertiary">{kebutuhan} kursi</span>
      </figcaption>
      <div className="mt-3 flex h-7 w-full gap-0.5" role="img" aria-label={`Komposisi kursi kebutuhan: ${aria}`}>
        {blok.map((b) => (
          <div
            key={b.kode}
            className={`flex h-full min-w-[6px] items-center overflow-hidden rounded-[4px] px-1.5 ${GAYA_BLOK[b.kode].blok}`}
            style={{ flexGrow: b.jumlah, flexBasis: 0 }}
          >
            {b.persen >= PERSEN_MIN_LABEL && (
              <span className={`text-[11px] font-semibold tabular-nums ${GAYA_BLOK[b.kode].teks}`}>{b.persen}%</span>
            )}
          </div>
        ))}
      </div>
      <ul className="mt-3 grid list-none grid-cols-2 gap-x-3 gap-y-1.5 p-0 text-xs [&>li]:m-0">
        {blok.map((b) => (
          <li key={b.kode} className="flex min-w-0 items-center gap-1.5">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-sm ${GAYA_BLOK[b.kode].swatch}`} aria-hidden />
            <span className="truncate text-content-secondary">{b.label}</span>
            <span className="ml-auto font-semibold tabular-nums text-content-primary">{b.jumlah}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
