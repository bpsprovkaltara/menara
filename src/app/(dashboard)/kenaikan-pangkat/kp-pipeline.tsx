import type { RingkasanKenaikanPangkatResult } from "@/core/use-cases/pak/RingkasanKenaikanPangkat";

const TAHAPAN_COLOR = ["bg-chart-1", "bg-chart-3", "bg-chart-2", "bg-success"];

/**
 * Server component murni CSS/div (tanpa ECharts) — 4 tahapan JF menuju
 * usulan KP. Judul "Tahapan" (bukan funnel): angka tidak strictly nested,
 * mis. siapUsul bisa melampaui memenuhiAk (usulan lama masih menunggu).
 */
export function KpPipeline({
  ringkasan,
}: {
  ringkasan: RingkasanKenaikanPangkatResult;
}) {
  const totalJf = Math.max(1, ringkasan.totalJf);
  const tahapan = [
    { label: "Total JF", count: ringkasan.totalJf },
    { label: "Memenuhi AK", count: ringkasan.memenuhiAk },
    { label: "Siap Diusulkan", count: ringkasan.siapUsul },
    { label: "Sudah Diusulkan", count: ringkasan.sudahDiusulkan },
  ];

  return (
    <div>
      <div className="space-y-3">
        {tahapan.map((t, i) => (
          <div key={t.label}>
            <div className="mb-1 flex items-baseline justify-between text-sm">
              <span className="text-content-secondary">{t.label}</span>
              <span className="font-display text-lg font-semibold tabular-nums text-content-primary">
                {t.count}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-sunken">
              <div
                className={`h-full rounded-full ${TAHAPAN_COLOR[i]}`}
                style={{ width: `${Math.max(2, (t.count / totalJf) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-content-tertiary">
        Perlu Dokumen {ringkasan.perluDokumen} · Perlu Uji Kompetensi{" "}
        {ringkasan.perluUjiKompetensi} · Data Jangkar Belum Lengkap{" "}
        {ringkasan.dataTidakLengkap}
      </p>
      <p className="mt-2 text-[10px] text-content-tertiary">
        * Proyeksi menggunakan rata-rata AK bulanan aktual (AkBulanan) yang
        telah diinput untuk tahun {ringkasan.tahun}. Bila belum ada data,
        diasumsikan predikat &ldquo;Baik&rdquo; (koefisien jenjang ÷ 12).
      </p>
    </div>
  );
}
