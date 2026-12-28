import type { EChartOption } from "@/presentation/components/charts/echart";
import { hslUntukECharts } from "@/presentation/components/charts/chart-color";
import {
  fmtAngka,
  garisBantu,
  isiTooltip,
  RADIUS_UJUNG,
  tooltipMenara,
  type ChartTokens,
} from "@/presentation/components/charts/chart-theme";
import { NAMA_BULAN } from "@/shared/utils/pak";

/** Jumlah berjalan per bulan: berapa pegawai sudah mencapai batas atas sampai bulan itu. */
export function kumulatifBulanan(counts: number[]): number[] {
  let jalan = 0;
  return counts.map((n) => (jalan += n));
}

/**
 * Option murni (tanpa DOM) distribusi bulan kenaikan pangkat: kolom navy per
 * bulan dan garis amber kumulatif pada sumbu yang sama (keduanya jumlah
 * pegawai, jadi satu sumbu). Hanya kolom bulan tersibuk dan ujung garis yang
 * diberi label; sisanya lewat tooltip, supaya angka tidak memenuhi tiap titik.
 */
export function buildDistribusiBulanOption(
  counts: number[],
  tahun: number,
  t: ChartTokens,
): EChartOption {
  const puncak = Math.max(0, ...counts);
  const iPuncak = puncak > 0 ? counts.indexOf(puncak) : -1;
  const kumulatif = kumulatifBulanan(counts);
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
        return isiTooltip(
          `${NAMA_BULAN[i + 1]} ${tahun}`,
          [
            { warna: t.seri[0], label: "Naik bulan ini", nilai: `${fmtAngka(counts[i] ?? 0)} pegawai` },
            { warna: t.seri[1], label: "Kumulatif", nilai: `${fmtAngka(kumulatif[i] ?? 0)} pegawai` },
          ],
          i === iPuncak ? "Bulan tersibuk" : undefined,
        );
      },
    },
    grid: { left: 4, right: 16, top: 28, bottom: 4, outerBoundsMode: "same", outerBoundsContain: "axisLabel" },
    xAxis: {
      type: "category",
      data: bulanPendek,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: t.garis } },
      axisLabel: { color: t.teksTersier, fontSize: 11, interval: 0, hideOverlap: true },
    },
    yAxis: {
      type: "value",
      axisLabel: { color: t.teksTersier, fontSize: 11 },
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: garisBantu(t),
      splitNumber: 4,
      minInterval: 1,
    },
    series: [
      {
        name: "Naik bulan ini",
        type: "bar",
        barMaxWidth: 20,
        data: counts.map((n, i) => ({
          value: n,
          itemStyle: { color: t.seri[0], borderRadius: [RADIUS_UJUNG, RADIUS_UJUNG, 0, 0] },
          label: {
            show: i === iPuncak,
            position: "top",
            distance: 4,
            color: t.teks,
            fontWeight: 600,
            fontSize: 11,
          },
        })),
        animationDuration: 600,
        animationEasing: "cubicOut",
      },
      {
        name: "Kumulatif",
        type: "line",
        data: kumulatif.map((n, i) => ({
          value: n,
          label: {
            show: i === kumulatif.length - 1 && n > 0,
            position: "top",
            color: t.teks,
            fontWeight: 600,
            fontSize: 11,
          },
        })),
        smooth: 0.25,
        symbol: "circle",
        symbolSize: 8,
        lineStyle: { width: 2, color: t.seri[1], cap: "round", join: "round" },
        itemStyle: { color: t.seri[1], borderColor: t.permukaan, borderWidth: 2 },
        areaStyle: { color: hslUntukECharts(t.amberTriplet, 0.1) },
        z: 3,
        animationDuration: 600,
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
