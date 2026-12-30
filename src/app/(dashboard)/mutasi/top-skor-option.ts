import type { EChartOption } from "@/presentation/components/charts/echart";
import {
  fmtAngka,
  garisBantu,
  garisReferensi,
  isiTooltip,
  tooltipMenara,
  type ChartTokens,
} from "@/presentation/components/charts/chart-theme";
import type { RankingBaris } from "@/core/use-cases/kelayakan/RankingKelayakan";

const PANJANG_NAMA = 22;
/** Panjang nama di label sumbu: lebih pendek di layar sempit supaya batang tetap terbaca. */
export const PANJANG_NAMA_SEMPIT = 12;

/** Potong nama panjang supaya label sumbu tidak memakan lebar batang di layar sempit. */
export function potongNama(nama: string, maks = PANJANG_NAMA): string {
  // `{`, `}` dan `|` adalah sintaks rich text ECharts; buang agar label tidak rusak.
  const bersih = nama.replace(/[{}|]/g, "").trim();
  return bersih.length > maks ? `${bersih.slice(0, maks - 1).trimEnd()}…` : bersih;
}

/**
 * Option murni (tanpa DOM) top-10 skor kelayakan sebagai lollipop: tangkai
 * tipis dari nol dan titik bercincin di skor, rank 1 di atas (yAxis
 * inverse). Hanya rank 1 yang amber (satu hal untuk dilihat); sisanya navy.
 * Lencana peringkat di label sumbu memakai warna podium (emas, navy,
 * terakota); skor tercetak di kanan titik. Garis referensi putus-putus
 * berwarna teks sekunder menandai rata-rata seluruh pegawai dinilai.
 */
export function buildTopSkorOption(
  top10: RankingBaris[],
  rataRata: number,
  t: ChartTokens,
  opsi: { panjangNama?: number } = {},
): EChartOption {
  const panjangNama = opsi.panjangNama ?? PANJANG_NAMA;
  const lencana = (rank: number) => (rank <= 3 ? `r${rank}` : "rn");
  const gayaLencana = (backgroundColor: string, color: string) => ({
    backgroundColor,
    color,
    borderRadius: 9,
    width: 18,
    height: 18,
    align: "center" as const,
    fontSize: 10,
    fontWeight: 700,
  });
  const warnaRank = (rank: number) => (rank === 1 ? t.seri[1] : t.seri[0]);
  const label = top10.map((b) => `{${lencana(b.rank)}|${b.rank}} {nama|${potongNama(b.namaLengkap, panjangNama)}}`);

  return {
    textStyle: { fontFamily: t.font },
    tooltip: {
      ...tooltipMenara(t),
      trigger: "item",
      formatter: (params) => {
        const p = Array.isArray(params) ? params[0] : params;
        const b = top10[p?.dataIndex ?? 0];
        if (!b) return "";
        const selisih = Math.round((b.totalPoin - rataRata) * 10) / 10;
        return isiTooltip(
          `#${b.rank} ${b.namaLengkap}`,
          [
            { warna: warnaRank(b.rank), label: "Total poin", nilai: fmtAngka(b.totalPoin) },
            {
              warna: t.teksSekunder,
              label: "Terhadap rata-rata",
              nilai: `${selisih >= 0 ? "+" : "−"}${fmtAngka(Math.abs(selisih), 1)}`,
            },
          ],
          [b.jabatan, b.unitKerja].filter(Boolean).join(" · "),
        );
      },
    },
    grid: { left: 4, right: 32, top: 8, bottom: 26, outerBoundsMode: "same", outerBoundsContain: "axisLabel" },
    xAxis: {
      type: "value",
      min: 0,
      axisLabel: { show: false },
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: garisBantu(t),
      splitNumber: 4,
    },
    yAxis: {
      type: "category",
      inverse: true,
      data: label,
      axisTick: { show: false },
      axisLine: { show: false },
      axisLabel: {
        color: t.teks,
        fontSize: 12,
        rich: {
          r1: gayaLencana(t.seri[1], t.teks),
          r2: gayaLencana(t.seri[0], t.permukaan),
          r3: gayaLencana(t.terakota, t.permukaan),
          rn: { ...gayaLencana(t.permukaanCekung, t.teksSekunder), fontWeight: 600 },
          nama: { color: t.teks, fontSize: 12, padding: [0, 0, 0, 4] },
        },
      },
    },
    series: [
      {
        // Tangkai lollipop: batang 2 px dari nol ke skor.
        name: "tangkai",
        type: "bar",
        barWidth: 2,
        silent: true,
        data: top10.map((b) => ({ value: b.totalPoin, itemStyle: { color: warnaRank(b.rank), opacity: 0.55 } })),
        markLine: { ...garisReferensi(t, `Rata-rata ${fmtAngka(rataRata, 1)}`), data: [{ xAxis: rataRata }] },
        animationDuration: 600,
      },
      {
        // Kepala lollipop: titik 12 px bercincin permukaan 2 px.
        name: "Total poin",
        type: "scatter",
        symbolSize: 12,
        data: top10.map((b, i) => ({
          value: [b.totalPoin, label[i] ?? ""],
          itemStyle: { color: warnaRank(b.rank), borderColor: t.permukaan, borderWidth: 2 },
        })),
        label: {
          show: true,
          position: "right",
          distance: 8,
          color: t.teks,
          fontWeight: 600,
          fontSize: 12,
          formatter: (p) => fmtAngka(Number(Array.isArray(p.value) ? p.value[0] : p.value)),
        },
        z: 3,
        animationDuration: 600,
      },
    ],
  };
}
