import type { RingkasanKenaikanPangkatResult } from "@/core/use-cases/pak/RingkasanKenaikanPangkat";

/**
 * Warna per tahap: dasar navy pudar (seluruh JF), navy pekat (memenuhi AK),
 * amber (siap diusulkan, tahap yang menunggu tindakan), teal (sudah selesai).
 * Sama dengan `--chart-*` yang dipakai grafik ECharts di halaman ini.
 */
const TAHAPAN = [
  { kunci: "totalJf", label: "Total JF", bar: "bg-[hsl(var(--navy-300))]", titik: "bg-[hsl(var(--navy-300))]" },
  { kunci: "memenuhiAk", label: "Memenuhi AK", bar: "bg-chart-1", titik: "bg-chart-1" },
  { kunci: "siapUsul", label: "Siap Diusulkan", bar: "bg-chart-2", titik: "bg-chart-2" },
  { kunci: "sudahDiusulkan", label: "Sudah Diusulkan", bar: "bg-chart-3", titik: "bg-chart-3" },
] as const;

/** Persen terhadap total JF, dibulatkan; `null` bila tidak ada JF. */
export function persenDariJf(jumlah: number, totalJf: number): number | null {
  if (totalJf <= 0) return null;
  return Math.round((jumlah / totalJf) * 100);
}

/**
 * Server component murni CSS/div (tanpa ECharts) — 4 tahapan JF menuju
 * usulan KP. Judul "Tahapan" (bukan funnel): angka tidak strictly nested,
 * mis. siapUsul bisa melampaui memenuhiAk (usulan lama masih menunggu).
 * Tiap baris: nomor tahap, label, angka Fraunces, porsi dari total JF, dan
 * batang membulat di atas lajur hangat.
 */
export function KpPipeline({
  ringkasan,
}: {
  ringkasan: RingkasanKenaikanPangkatResult;
}) {
  const skala = Math.max(1, ringkasan.totalJf);
  const hambatan = [
    { label: "Perlu Dokumen", nilai: ringkasan.perluDokumen },
    { label: "Perlu Uji Kompetensi", nilai: ringkasan.perluUjiKompetensi },
    { label: "Data Jangkar Belum Lengkap", nilai: ringkasan.dataTidakLengkap },
  ];

  return (
    <div>
      <ol className="flex list-none flex-col gap-4 p-0 [&>li]:m-0">
        {TAHAPAN.map((t, i) => {
          const jumlah = ringkasan[t.kunci];
          const persen = i === 0 ? null : persenDariJf(jumlah, ringkasan.totalJf);
          return (
            <li key={t.kunci} className="grid grid-cols-[1.75rem_1fr] items-start gap-x-3">
              <span
                className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-surface-sunken text-xs font-semibold tabular-nums text-content-secondary"
                aria-hidden
              >
                {i + 1}
              </span>
              <div className="min-w-0">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-sm text-content-secondary">{t.label}</span>
                  <span className="flex shrink-0 items-baseline gap-2">
                    {persen !== null && (
                      <span className="text-xs tabular-nums text-content-tertiary">
                        {persen}% JF
                      </span>
                    )}
                    <span className="font-display text-xl font-semibold tabular-nums text-content-primary">
                      {jumlah}
                    </span>
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-surface-sunken">
                  <div
                    className={`h-full rounded-full ${t.bar}`}
                    style={{ width: `${jumlah > 0 ? Math.max(3, Math.min(100, (jumlah / skala) * 100)) : 0}%` }}
                  />
                </div>
              </div>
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
