import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { RantaiLuruh } from "./abk-presenters";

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
}: {
  luruh: RantaiLuruh[];
  tahun: number | null;
}) {
  const kebocoran = luruh.filter((l) => l.nilai > 0);
  if (kebocoran.length === 0) return null;

  return (
    <>
      <span className="mx-1 w-px self-stretch bg-border-subtle" aria-hidden />
      {kebocoran.map((l) => (
        <LuruhChip key={l.status} luruh={l} tahun={tahun} />
      ))}
    </>
  );
}
