import { NAMA_BULAN } from "@/shared/utils/pak";

/** Lima tingkat intensitas navy (0 = tanpa pegawai). */
export function tingkatIntensitas(jumlah: number, puncak: number): 0 | 1 | 2 | 3 | 4 {
  if (jumlah <= 0 || puncak <= 0) return 0;
  const rasio = jumlah / puncak;
  if (rasio > 0.75) return 4;
  if (rasio > 0.5) return 3;
  if (rasio > 0.25) return 2;
  return 1;
}

const LATAR = [
  "bg-[hsl(var(--surface-raised))] text-content-tertiary",
  "bg-[hsl(var(--navy-100))] text-content-primary",
  "bg-[hsl(var(--navy-300))] text-content-primary",
  "bg-[hsl(var(--navy-600))] text-[hsl(var(--primary-foreground))]",
  "bg-[hsl(var(--navy-800))] text-[hsl(var(--primary-foreground))]",
] as const;

/**
 * `KalenderKenaikan` — kalender 12 bulan di slot `aside` InsightBand Kenaikan
 * Pangkat: tiap ubin satu bulan, makin gelap makin banyak pegawai yang
 * mencapai batas atas (satu hue navy, sekuensial). Bulan tersibuk diberi
 * cincin amber. Angka tercetak di ubin, jadi warna bukan satu-satunya
 * penanda. Server Component murni CSS.
 */
export function KalenderKenaikan({ counts, tahun }: { counts: number[]; tahun: number }) {
  const puncak = Math.max(0, ...counts);
  const total = counts.reduce((s, n) => s + n, 0);

  return (
    <figure className="w-full rounded-xl bg-surface-sunken/70 p-4 @2xl:w-80">
      <figcaption className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium text-content-secondary">Kalender kenaikan {tahun}</span>
        <span className="tabular-nums text-content-tertiary">{total} pegawai</span>
      </figcaption>
      <ol className="mt-3 grid list-none grid-cols-4 gap-1.5 p-0 [&>li]:m-0">
        {counts.map((n, i) => {
          const tingkat = tingkatIntensitas(n, puncak);
          const adalahPuncak = puncak > 0 && n === puncak;
          return (
            <li
              key={i}
              aria-label={`${NAMA_BULAN[i + 1]}: ${n} pegawai${adalahPuncak ? ", bulan tersibuk" : ""}`}
              className={`flex h-12 flex-col justify-between rounded-lg px-2 py-1.5 ${LATAR[tingkat]} ${
                adalahPuncak ? "ring-2 ring-chart-2 ring-offset-1 ring-offset-[hsl(var(--surface-sunken))]" : ""
              }`}
            >
              <span className="text-[10px] font-medium uppercase tracking-wide opacity-80">
                {NAMA_BULAN[i + 1]?.slice(0, 3)}
              </span>
              <span className="text-sm font-semibold tabular-nums">{n > 0 ? n : "–"}</span>
            </li>
          );
        })}
      </ol>
      <div className="mt-3 flex items-center gap-1.5 text-[10px] text-content-tertiary" aria-hidden>
        Sedikit
        {[1, 2, 3, 4].map((tingkat) => (
          <span key={tingkat} className={`h-2.5 w-4 rounded-sm ${LATAR[tingkat].split(" ")[0]}`} />
        ))}
        Banyak
        <span className="ml-auto inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm ring-2 ring-chart-2" /> Tersibuk
        </span>
      </div>
    </figure>
  );
}
