import Link from "next/link";
import type { RingkasanKenaikanPangkatResult } from "@/core/use-cases/pak/RingkasanKenaikanPangkat";

/**
 * Warna per tahap: dasar navy pudar (seluruh JF), navy pekat (memenuhi AK),
 * amber (siap diusulkan, tahap yang menunggu tindakan), teal (sudah selesai).
 * Sama dengan `--chart-*` yang dipakai grafik ECharts di halaman ini.
 */
const TAHAPAN = [
  { kunci: "totalJf", label: "Total JF", isi: "bg-[hsl(var(--navy-300))]" },
  { kunci: "memenuhiAk", label: "Memenuhi AK", isi: "bg-chart-1" },
  { kunci: "siapUsul", label: "Siap Diusulkan", isi: "bg-chart-2" },
  { kunci: "sudahDiusulkan", label: "Sudah Diusulkan", isi: "bg-chart-3" },
] as const;

/** Persen terhadap total JF, dibulatkan; `null` bila tidak ada JF. */
export function persenDariJf(jumlah: number, totalJf: number): number | null {
  if (totalJf <= 0) return null;
  return Math.round((jumlah / totalJf) * 100);
}

/**
 * Server component murni CSS/div (tanpa ECharts) — 4 tahapan JF menuju
 * usulan KP sebagai kolom berdiri berdampingan: tinggi kolom sebanding
 * jumlahnya terhadap total JF, angka di atas, nama dan porsi JF di bawah.
 * Judul "Tahapan" (bukan funnel): angka tidak strictly nested, mis. siapUsul
 * bisa melampaui memenuhiAk (usulan lama masih menunggu).
 */
export function KpPipeline({
  ringkasan,
  hrefTahap = {},
}: {
  ringkasan: RingkasanKenaikanPangkatResult;
  /** Tautan per tahap ke daftar usulan terfilter (mis. siapUsul → status=SIAP_USUL). */
  hrefTahap?: Partial<Record<(typeof TAHAPAN)[number]["kunci"], string>>;
}) {
  const skala = Math.max(1, ...TAHAPAN.map((t) => ringkasan[t.kunci]));
  const hambatan = [
    { label: "Perlu Dokumen", nilai: ringkasan.perluDokumen },
    { label: "Perlu Uji Kompetensi", nilai: ringkasan.perluUjiKompetensi },
    { label: "Data Jangkar Belum Lengkap", nilai: ringkasan.dataTidakLengkap },
  ];

  return (
    <div>
      <ol className="grid list-none grid-cols-4 items-end gap-3 p-0 sm:gap-5 [&>li]:m-0">
        {TAHAPAN.map((t, i) => {
          const jumlah = ringkasan[t.kunci];
          const persen = i === 0 ? null : persenDariJf(jumlah, ringkasan.totalJf);
          const tinggi = jumlah > 0 ? Math.max(4, (jumlah / skala) * 100) : 0;
          return (
            <li key={t.kunci} className="flex min-w-0 flex-col items-stretch">
              <span className="text-center text-2xl font-semibold text-content-primary">
                {jumlah}
              </span>
              <div className="mt-2 flex h-32 items-end overflow-hidden rounded-md bg-surface-sunken">
                <div
                  className={`w-full rounded-t-[4px] ${t.isi}`}
                  style={{ height: `${tinggi}%` }}
                />
              </div>
              <span className="mt-2 flex items-center gap-1.5 text-xs font-medium text-content-secondary">
                <span
                  className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-[10px] font-semibold tabular-nums text-content-tertiary"
                  aria-hidden
                >
                  {i + 1}
                </span>
                {hrefTahap[t.kunci] ? (
                  <Link
                    href={hrefTahap[t.kunci]!}
                    className="min-w-0 leading-tight text-primary underline-offset-2 hover:underline"
                  >
                    {t.label}
                  </Link>
                ) : (
                  <span className="min-w-0 leading-tight">{t.label}</span>
                )}
              </span>
              <span className="mt-0.5 pl-[22px] text-[11px] tabular-nums text-content-tertiary">
                {persen === null ? "dasar" : `${persen}% JF`}
              </span>
            </li>
          );
        })}
      </ol>
      <dl className="mt-5 flex flex-wrap gap-2">
        {hambatan.map((h) => (
          <div
            key={h.label}
            className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle px-2.5 py-1 text-xs"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${h.nilai > 0 ? "bg-chart-4" : "bg-border-strong"}`}
              aria-hidden
            />
            <dt className="text-content-secondary">{h.label}</dt>
            <dd className="font-semibold tabular-nums text-content-primary">{h.nilai}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-[11px] leading-relaxed text-content-tertiary">
        * Proyeksi menggunakan rata-rata AK bulanan aktual (AkBulanan) yang
        telah diinput untuk tahun {ringkasan.tahun}. Bila belum ada data,
        diasumsikan predikat &ldquo;Baik&rdquo; (koefisien jenjang ÷ 12).
      </p>
    </div>
  );
}
