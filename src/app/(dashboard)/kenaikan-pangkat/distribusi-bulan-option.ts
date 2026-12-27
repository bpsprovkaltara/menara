import type { EChartOption } from "@/presentation/components/charts/echart";
import { hslUntukECharts } from "@/presentation/components/charts/chart-color";
import {
  fmtAngka,
  gradienBatang,
  isiTooltip,
  tooltipMenara,
  type ChartTokens,
} from "@/presentation/components/charts/chart-theme";
import { NAMA_BULAN } from "@/shared/utils/pak";

/**
 * Option murni (tanpa DOM) untuk distribusi bulan kenaikan pangkat. Batang
 * navy bergradien dengan sudut atas membulat di atas lajur abu hangat; bulan
 * puncak diberi amber supaya bulan tersibuk langsung terlihat. Angka tercetak
 * di atas batang non-nol, jadi label sumbu Y tidak perlu tampil.
 */
export function buildDistribusiBulanOption(
  counts: number[],
  tahun: number,
  t: ChartTokens,
): EChartOption {
  const puncak = Math.max(0, ...counts);
  const adalahPuncak = (n: number) => puncak > 0 && n === puncak;
  const bulanPendek = NAMA_BULAN.slice(1).map((b) => b.slice(0, 3));

  return {
    textStyle: { fontFamily: t.font },
    tooltip: {
      ...tooltipMenara(t),
      trigger: "axis",
      axisPointer: {
        type: "shadow",
        shadowStyle: { color: hslUntukECharts(t.navyTriplet, 0.06) },
      },
      formatter: (params) => {
        const p = Array.isArray(params) ? params[0] : params;
        const i = p?.dataIndex ?? 0;
        const jumlah = counts[i] ?? 0;
        return isiTooltip(
          `${NAMA_BULAN[i + 1]} ${tahun}`,
          [
            {
              warna: adalahPuncak(jumlah) ? t.seri[1] : t.seri[0],
              label: "Diproyeksikan naik",
              nilai: `${fmtAngka(jumlah)} pegawai`,
            },
          ],
          adalahPuncak(jumlah) ? "Bulan tersibuk" : undefined,
        );
      },
    },
    grid: { left: 4, right: 4, top: 24, bottom: 4, outerBoundsMode: "same", outerBoundsContain: "axisLabel" },
    xAxis: {
      type: "category",
      data: bulanPendek,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: t.garis } },
      axisLabel: { color: t.teksTersier, fontSize: 11, interval: 0, hideOverlap: true },
    },
    yAxis: {
      type: "value",
      axisLabel: { show: false },
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: t.garis, type: "dashed" } },
      splitNumber: 3,
      minInterval: 1,
    },
    series: [
      {
        type: "bar",
        barMaxWidth: 28,
        barCategoryGap: "38%",
        showBackground: true,
        backgroundStyle: { color: t.permukaanCekung, borderRadius: [6, 6, 0, 0] },
        data: counts.map((n) => ({
          value: n,
          itemStyle: {
            color: gradienBatang(adalahPuncak(n) ? t.amberTriplet : t.navyTriplet, "vertikal"),
            borderRadius: [6, 6, 0, 0],
          },
          label: {
            show: n > 0,
            position: "top",
            distance: 4,
            color: adalahPuncak(n) ? t.teks : t.teksSekunder,
            fontWeight: adalahPuncak(n) ? 600 : 500,
            fontSize: 11,
          },
        })),
        animationDuration: 600,
        animationEasing: "cubicOut",
      },
    ],
  };
}

/** Kalimat ringkas untuk pembaca layar (aria-label grafik). */
export function ringkasDistribusiBulan(counts: number[], tahun: number): string {
  const total = counts.reduce((s, n) => s + n, 0);
  if (total === 0) return `Belum ada proyeksi kenaikan pangkat pada ${tahun}.`;
  const puncak = Math.max(...counts);
  const bulan = NAMA_BULAN[counts.indexOf(puncak) + 1];
  return `${total} pegawai diproyeksikan naik pangkat pada ${tahun}; terbanyak ${bulan} (${puncak}).`;
}
