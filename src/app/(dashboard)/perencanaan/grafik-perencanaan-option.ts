import type { EChartOption } from "@/presentation/components/charts/echart";
import { hslUntukECharts } from "@/presentation/components/charts/chart-color";
import {
  fmtAngka,
  garisBantu,
  garisReferensi,
  isiTooltip,
  RADIUS_UJUNG,
  tooltipMenara,
  type ChartTokens,
} from "@/presentation/components/charts/chart-theme";
import type { LangkahAlur, SelisihSatker } from "./abk-presenters";

/** Label sumbu dua baris: kata terakhir turun ke baris kedua. */
export function labelDuaBaris(label: string): string {
  const kata = label.split(" ");
  if (kata.length < 2) return label;
  return `${kata.slice(0, -1).join(" ")}\n${kata[kata.length - 1]}`;
}

/** Label pendek sumbu untuk kartu sempit; nama lengkap tetap di tooltip. */
const LABEL_RINGKAS: Record<string, string> = {
  "Pegawai aktif": "Aktif",
  "Tugas belajar": "Tugas\nbelajar",
  "Status belum lengkap": "Status\nbelum",
  "Pegawai tersedia": "Tersedia",
  "Belum terpetakan": "Belum\npetakan",
  "Konflik satuan kerja": "Konflik",
  "Mengisi formasi": "Formasi",
};

/**
 * Option murni grafik air terjun alur pegawai → formasi. Tiga total berdiri
 * dari nol (slate, navy sedang, navy pekat); kebocoran melayang turun dalam
 * coral muda dengan label "−n". Garis referensi putus-putus menandai
 * kebutuhan, jadi jarak ujung "Mengisi formasi" ke garis itu adalah gap.
 */
export function buildAlurPegawaiOption(
  langkah: LangkahAlur[],
  kebutuhan: number,
  t: ChartTokens,
  opsi: { ringkas?: boolean } = {},
): EChartOption {
  const labelSumbu = (label: string) =>
    opsi.ringkas ? (LABEL_RINGKAS[label] ?? label.split(" ")[0] ?? label) : labelDuaBaris(label);
  const warnaTotal = [t.seri[4], hslUntukECharts(t.navyTriplet, 0.7), t.seri[0]];
  let iTotal = 0;
  const warna = langkah.map((l) => (l.jenis === "total" ? warnaTotal[Math.min(iTotal++, 2)]! : t.seri[3]));

  return {
    textStyle: { fontFamily: t.font },
    tooltip: {
      ...tooltipMenara(t),
      trigger: "axis",
      axisPointer: { type: "shadow", shadowStyle: { color: hslUntukECharts(t.navyTriplet, 0.05) } },
      formatter: (params) => {
        const p = Array.isArray(params) ? params[0] : params;
        const l = langkah[p?.dataIndex ?? 0];
        if (!l) return "";
        return isiTooltip(
          l.label,
          [
            {
              warna: warna[p?.dataIndex ?? 0] ?? t.seri[0],
              label: l.jenis === "total" ? "Jumlah pegawai" : "Keluar dari rantai",
              nilai: `${l.jenis === "kurang" ? "−" : ""}${fmtAngka(l.nilai)}`,
            },
          ],
          kebutuhan > 0 ? `Kebutuhan formasi ${fmtAngka(kebutuhan)} pegawai` : undefined,
        );
      },
    },
    grid: { left: 4, right: 8, top: 28, bottom: 4, outerBoundsMode: "same", outerBoundsContain: "axisLabel" },
    xAxis: {
      type: "category",
      data: langkah.map((l) => labelSumbu(l.label)),
      axisTick: { show: false },
      axisLine: { lineStyle: { color: t.garis } },
      axisLabel: { color: t.teksTersier, fontSize: opsi.ringkas ? 9 : 10, lineHeight: 12, interval: 0 },
    },
    yAxis: {
      type: "value",
      minInterval: 1,
      axisLabel: { color: t.teksTersier, fontSize: 11 },
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: garisBantu(t),
      splitNumber: 4,
      max: (v) => Math.max(v.max, kebutuhan),
    },
    series: [
      {
        // Pangkal tak terlihat yang mengangkat batang kebocoran.
        name: "dasar",
        type: "bar",
        stack: "alur",
        silent: true,
        itemStyle: { color: "transparent" },
        emphasis: { disabled: true },
        data: langkah.map((l) => l.dasar),
      },
      {
        name: "nilai",
        type: "bar",
        stack: "alur",
        barMaxWidth: 24,
        data: langkah.map((l, i) => ({
          value: l.nilai,
          itemStyle: {
            color: warna[i],
            opacity: l.jenis === "kurang" ? 0.75 : 1,
            borderRadius: [RADIUS_UJUNG, RADIUS_UJUNG, l.jenis === "kurang" ? RADIUS_UJUNG : 0, l.jenis === "kurang" ? RADIUS_UJUNG : 0],
          },
          label: {
            show: l.jenis === "total" || l.nilai > 0,
            position: "top",
            distance: 4,
            color: l.jenis === "total" ? t.teks : t.teksSekunder,
            fontWeight: l.jenis === "total" ? 600 : 500,
            fontSize: 11,
            formatter: l.jenis === "kurang" ? `−${fmtAngka(l.nilai)}` : fmtAngka(l.nilai),
          },
        })),
        markLine:
          kebutuhan > 0
            ? { ...garisReferensi(t, `Kebutuhan ${fmtAngka(kebutuhan)}`, "insideEndTop"), data: [{ yAxis: kebutuhan }] }
            : undefined,
        animationDuration: 600,
      },
    ],
  };
}

/**
 * Option murni grafik divergen selisih per satker: kekurangan (positif)
 * memanjang ke kanan dalam coral, kelebihan (negatif) ke kiri dalam teal,
 * sama dengan pengodean `SelisihBadge`. Nol tampil sebagai titik abu.
 */
export function buildSelisihSatkerOption(data: SelisihSatker[], t: ChartTokens): EChartOption {
  const batas = Math.max(1, ...data.map((d) => Math.abs(d.selisih)));
  const fmtTanda = (n: number) => (n > 0 ? `+${fmtAngka(n)}` : n < 0 ? `−${fmtAngka(-n)}` : "0");
  return {
    textStyle: { fontFamily: t.font },
    tooltip: {
      ...tooltipMenara(t),
      trigger: "item",
      formatter: (params) => {
        const p = Array.isArray(params) ? params[0] : params;
        const d = data[p?.dataIndex ?? 0];
        if (!d) return "";
        return isiTooltip(d.label, [
          {
            warna: d.selisih > 0 ? t.seri[3] : d.selisih < 0 ? t.seri[2] : t.garis,
            label: d.selisih > 0 ? "Kurang pegawai" : d.selisih < 0 ? "Lebih pegawai" : "Seimbang",
            nilai: fmtTanda(d.selisih),
          },
        ]);
      },
    },
    grid: { left: 4, right: 28, top: 4, bottom: 4, outerBoundsMode: "same", outerBoundsContain: "axisLabel" },
    xAxis: {
      type: "value",
      min: -batas,
      max: batas,
      axisLabel: { show: false },
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { show: false },
    },
    yAxis: {
      type: "category",
      inverse: true,
      data: data.map((d) => d.label),
      axisTick: { show: false },
      // Label tetap di tepi kiri; garis nol digambar sebagai markLine di tengah.
      axisLine: { show: false, onZero: false },
      axisLabel: { color: t.teks, fontSize: 12, margin: 8 },
    },
    series: [
      {
        type: "bar",
        barMaxWidth: 16,
        data: data.map((d) => ({
          value: d.selisih === 0 ? batas * 0.015 : d.selisih,
          itemStyle: {
            color: d.selisih > 0 ? t.seri[3] : d.selisih < 0 ? t.seri[2] : t.garis,
            borderRadius: d.selisih >= 0 ? [0, RADIUS_UJUNG, RADIUS_UJUNG, 0] : [RADIUS_UJUNG, 0, 0, RADIUS_UJUNG],
          },
          label: {
            show: true,
            position: d.selisih < 0 ? "left" : "right",
            distance: 6,
            color: t.teks,
            fontWeight: 600,
            fontSize: 12,
            formatter: fmtTanda(d.selisih),
          },
        })),
        markLine: {
          symbol: "none",
          silent: true,
          lineStyle: { type: "solid", color: t.teksTersier, width: 1 },
          label: { show: false },
          data: [{ xAxis: 0 }],
        },
        animationDuration: 600,
      },
    ],
  };
}
