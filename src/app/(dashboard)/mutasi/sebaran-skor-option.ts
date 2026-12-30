import type { EChartOption } from "@/presentation/components/charts/echart";
import {
  fmtAngka,
  garisBantu,
  isiTooltip,
  RADIUS_UJUNG,
  tooltipMenara,
  type ChartTokens,
} from "@/presentation/components/charts/chart-theme";

export interface RentangSkor {
  /** Batas bawah inklusif. */
  dari: number;
  /** Batas atas eksklusif (kecuali rentang terakhir, inklusif). */
  sampai: number;
  jumlah: number;
}

/** Median dari daftar yang sudah terurut naik; 0 bila kosong. */
export function median(urut: number[]): number {
  if (urut.length === 0) return 0;
  const tengah = Math.floor(urut.length / 2);
  return urut.length % 2 === 1 ? urut[tengah]! : ((urut[tengah - 1] ?? 0) + (urut[tengah] ?? 0)) / 2;
}

/**
 * Kelompokkan skor ke rentang selebar `lebar` poin, dari 0 sampai skor
 * tertinggi. Rentang kosong di tengah tetap ada supaya jarak terbaca.
 */
export function kelompokkanSkor(skor: number[], lebar = 5): RentangSkor[] {
  if (skor.length === 0) return [];
  const maks = Math.max(...skor);
  const banyak = Math.max(1, Math.floor(maks / lebar) + 1);
  const rentang: RentangSkor[] = Array.from({ length: banyak }, (_, i) => ({
    dari: i * lebar,
    sampai: (i + 1) * lebar,
    jumlah: 0,
  }));
  for (const s of skor) {
    const i = Math.min(banyak - 1, Math.max(0, Math.floor(s / lebar)));
    rentang[i]!.jumlah += 1;
  }
  return rentang;
}

/**
 * Option murni histogram sebaran skor: kolom navy satu hue per rentang poin,
 * jarak 2 px antarkolom, rentang yang memuat rata-rata ditandai teks di
 * tooltip. Rentang dengan skor tertinggi (podium) diberi amber.
 */
export function buildSebaranSkorOption(
  rentang: RentangSkor[],
  rataRata: number,
  t: ChartTokens,
): EChartOption {
  const iTertinggi = rentang.length - 1;
  const iRata = rentang.findIndex((r) => rataRata >= r.dari && rataRata < r.sampai);
  return {
    textStyle: { fontFamily: t.font },
    tooltip: {
      ...tooltipMenara(t),
      trigger: "axis",
      axisPointer: { type: "shadow", shadowStyle: { color: "rgba(15,23,42,0.04)" } },
      formatter: (params) => {
        const p = Array.isArray(params) ? params[0] : params;
        const r = rentang[p?.dataIndex ?? 0];
        if (!r) return "";
        return isiTooltip(
          `${fmtAngka(r.dari)}–${fmtAngka(r.sampai - 1)} poin`,
          [{ warna: p?.dataIndex === iTertinggi ? t.seri[1] : t.seri[0], label: "Pegawai", nilai: fmtAngka(r.jumlah) }],
          p?.dataIndex === iRata ? `Rata-rata ${fmtAngka(rataRata, 1)} ada di rentang ini` : undefined,
        );
      },
    },
    grid: { left: 4, right: 4, top: 20, bottom: 4, outerBoundsMode: "same", outerBoundsContain: "axisLabel" },
    xAxis: {
      type: "category",
      data: rentang.map((r) => `${r.dari}`),
      axisTick: { show: false },
      axisLine: { lineStyle: { color: t.garis } },
      axisLabel: { color: t.teksTersier, fontSize: 11, hideOverlap: true },
      name: "poin",
      nameLocation: "end",
      nameTextStyle: { color: t.teksTersier, fontSize: 11 },
    },
    yAxis: {
      type: "value",
      minInterval: 1,
      axisLabel: { color: t.teksTersier, fontSize: 11 },
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: garisBantu(t),
      splitNumber: 3,
    },
    series: [
      {
        type: "bar",
        barCategoryGap: 2,
        barMaxWidth: 24,
        data: rentang.map((r, i) => ({
          value: r.jumlah,
          itemStyle: {
            color: i === iTertinggi ? t.seri[1] : t.seri[0],
            borderRadius: [RADIUS_UJUNG, RADIUS_UJUNG, 0, 0],
          },
        })),
        label: {
          show: true,
          position: "top",
          distance: 3,
          color: t.teksSekunder,
          fontSize: 11,
          formatter: (p) => (Number(p.value) > 0 ? fmtAngka(Number(p.value)) : ""),
        },
        animationDuration: 600,
      },
    ],
  };
}
