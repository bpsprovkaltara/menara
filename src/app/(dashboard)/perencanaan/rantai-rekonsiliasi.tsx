import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { RantaiLuruh, SkalaRantaiPemenuhan } from "./abk-presenters";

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

const WARNA_BATANG: Record<SkalaRantaiPemenuhan["batang"][number]["kode"], string> = {
  aktif: "bg-[hsl(var(--navy-200))]",
  tersedia: "bg-[hsl(var(--navy-500))]",
  terpetakan: "bg-chart-1",
};

/**
 * `RantaiPemenuhan` — infografis di slot `aside` InsightBand: tiga batang dari
 * pegawai aktif, ke pegawai tersedia, ke kursi formasi yang terisi, dengan
 * penanda amber putus-putus di posisi kebutuhan. Jarak antara ujung batang
 * "Mengisi formasi" dan penanda adalah gap yang dibaca persen di kiri; jarak
 * antarbatang adalah kebocoran yang chipnya bisa diklik di deret chip.
 *
 * Murni CSS (Server Component, tanpa ECharts) supaya tampil tanpa JavaScript
 * dan tidak bergeser saat hidrasi. Nilai ada di teks, bukan hanya di lebar
 * batang, jadi pembaca layar mendapat angka yang sama.
 */
export function RantaiPemenuhan({ skala }: { skala: SkalaRantaiPemenuhan }) {
  const penanda = skala.penandaPersen;
  return (
    <figure className="w-full rounded-xl bg-surface-sunken/70 p-4 sm:w-80">
      <figcaption className="text-xs font-medium text-content-secondary">
        Dari pegawai ke kursi formasi
      </figcaption>
      <ul className="mt-3 flex list-none flex-col gap-3 p-0 [&>li]:m-0">
        {skala.batang.map((b) => (
          <li key={b.kode}>
            <div className="flex items-baseline justify-between gap-3 text-xs">
              <span className="text-content-secondary">{b.label}</span>
              <span className="font-semibold tabular-nums text-content-primary">{b.nilai}</span>
            </div>
            <div className="relative mt-1 h-2.5 w-full rounded-full bg-[hsl(var(--surface-raised))]">
              <div
                className={`h-full rounded-full ${WARNA_BATANG[b.kode]}`}
                style={{ width: `${b.nilai > 0 ? Math.max(2, b.lebarPersen) : 0}%` }}
              />
              {penanda !== null && (
                <span
                  className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-chart-2"
                  style={{ left: `${penanda}%` }}
                  aria-hidden
                />
              )}
            </div>
          </li>
        ))}
      </ul>
      {penanda !== null && (
        <p className="mt-3 flex items-center gap-2 text-xs text-content-secondary">
          <span className="h-3 w-0.5 rounded-full bg-chart-2" aria-hidden />
          Kebutuhan
          <span className="font-semibold tabular-nums text-content-primary">{skala.kebutuhan}</span>
          <span className="text-content-tertiary">pegawai</span>
        </p>
      )}
    </figure>
  );
}
