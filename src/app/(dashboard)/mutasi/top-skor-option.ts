import type { EChartOption } from "@/presentation/components/charts/echart";
import {
  fmtAngka,
  gradienBatang,
  isiTooltip,
  tooltipMenara,
  type ChartTokens,
} from "@/presentation/components/charts/chart-theme";
import type { RankingBaris } from "@/core/use-cases/kelayakan/RankingKelayakan";

const PANJANG_NAMA = 22;

/** Potong nama panjang supaya label sumbu tidak memakan lebar batang di layar sempit. */
export function potongNama(nama: string, maks = PANJANG_NAMA): string {
  // `{`, `}` dan `|` adalah sintaks rich text ECharts; buang agar label tidak rusak.
  const bersih = nama.replace(/[{}|]/g, "").trim();
  return bersih.length > maks ? `${bersih.slice(0, maks - 1).trimEnd()}…` : bersih;
}

/** Panjang nama di label sumbu: lebih pendek di layar sempit supaya batang tetap terbaca. */
export const PANJANG_NAMA_SEMPIT = 12;

/**
 * Option murni (tanpa DOM) top-10 skor kelayakan — rank 1 di atas (yAxis
 * inverse). Hanya rank 1 yang amber (satu hal untuk dilihat); sisanya navy,
 * bergradien dengan ujung membulat di atas lajur hangat. Lencana peringkat
 * di label sumbu memakai warna podium InsightBand (emas, navy, terakota);
 * skor tercetak di ujung batang. Garis putus coral menandai rata-rata seluruh
 * pegawai dinilai.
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
            {
              warna: b.rank === 1 ? t.seri[1] : t.seri[0],
              label: "Total poin",
              nilai: fmtAngka(b.totalPoin),
            },
            {
              warna: t.seri[3],
              label: "Terhadap rata-rata",
              nilai: `${selisih >= 0 ? "+" : "−"}${fmtAngka(Math.abs(selisih), 1)}`,
            },
          ],
          [b.jabatan, b.unitKerja].filter(Boolean).join(" · "),
        );
      },
    },
    grid: { left: 4, right: 36, top: 26, bottom: 26, outerBoundsMode: "same", outerBoundsContain: "axisLabel" },
    xAxis: {
      type: "value",
      axisLabel: { show: false },
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: t.garis, type: "dashed" } },
      splitNumber: 4,
    },
    yAxis: {
      type: "category",
      inverse: true,
      data: top10.map((b) => `{${lencana(b.rank)}|${b.rank}} {nama|${potongNama(b.namaLengkap, panjangNama)}}`),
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
        type: "bar",
        barMaxWidth: 16,
        showBackground: true,
        backgroundStyle: { color: t.permukaanCekung, borderRadius: 8 },
        data: top10.map((b) => ({
          value: b.totalPoin,
          itemStyle: {
            color: gradienBatang(b.rank === 1 ? t.amberTriplet : t.navyTriplet, "horizontal"),
            borderRadius: 8,
          },
        })),
        label: {
          show: true,
          position: "right",
          distance: 6,
          color: t.teks,
          fontWeight: 600,
          fontSize: 12,
          formatter: (p) => fmtAngka(Number(p.value)),
        },
        markLine: {
          symbol: "none",
          silent: true,
          lineStyle: { type: "dashed", color: t.seri[3], width: 1.5 },
          label: {
            // yAxis inverse: ujung "end" garis vertikal ada di bawah plot.
            position: "end",
            formatter: `Rata-rata ${fmtAngka(rataRata, 1)}`,
            color: t.teksSekunder,
            fontSize: 11,
          },
          data: [{ xAxis: rataRata }],
        },
        animationDuration: 600,
        animationEasing: "cubicOut",
      },
    ],
  };
}
