import type { TooltipComponentOption } from "echarts/components";
import { hslUntukECharts, readChartColorVar } from "./chart-color";

/**
 * Tema bersama grafik ringkasan modul (Perencanaan, Kenaikan Pangkat, Mutasi).
 *
 * Canvas ECharts tidak bisa membaca `hsl(var(--token))`, jadi token warna,
 * teks, garis, dan font dibaca sekali saat mount (`useChartTokens`) lalu
 * diteruskan ke builder option yang murni, tanpa DOM, dan bisa diuji. Semua
 * grafik memakai tooltip, sumbu, dan gradien yang sama supaya tiap modul
 * terasa satu keluarga.
 */
export interface ChartTokens {
  /** Warna seri `--chart-1` … `--chart-5` dalam sintaks koma zrender. */
  seri: [string, string, string, string, string];
  teks: string;
  teksSekunder: string;
  teksTersier: string;
  garis: string;
  permukaan: string;
  permukaanCekung: string;
  /** `--warm-800`, lencana peringkat 3 (sama dengan podium). */
  terakota: string;
  /** Triplet mentah navy & amber untuk gradien dan versi transparan. */
  navyTriplet: string;
  amberTriplet: string;
  font: string;
}

const FONT_CADANGAN = "IBM Plex Sans, system-ui, sans-serif";

/** Baca token dari `:root`. Hanya di klien (butuh `getComputedStyle`). */
export function bacaChartTokens(): ChartTokens {
  const warna = (v: string) => hslUntukECharts(readChartColorVar(v));
  const seri = [1, 2, 3, 4, 5].map((n) => warna(`--chart-${n}`)) as ChartTokens["seri"];
  const font = getComputedStyle(document.body).fontFamily || FONT_CADANGAN;
  return {
    seri,
    teks: warna("--content-primary"),
    teksSekunder: warna("--content-secondary"),
    teksTersier: warna("--content-tertiary"),
    garis: warna("--border-subtle"),
    permukaan: warna("--surface-raised"),
    permukaanCekung: warna("--surface-sunken"),
    terakota: warna("--warm-800"),
    navyTriplet: readChartColorVar("--chart-1"),
    amberTriplet: readChartColorVar("--chart-2"),
    font,
  };
}

/** Escape teks bebas (nama pegawai, unit) sebelum masuk HTML tooltip. */
export function escapeHtml(teks: string): string {
  return teks
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Tooltip kartu putih berborder halus — sama dengan popover design system. */
export function tooltipMenara(t: ChartTokens): TooltipComponentOption {
  return {
    backgroundColor: t.permukaan,
    borderColor: t.garis,
    borderWidth: 1,
    padding: [8, 12],
    textStyle: { color: t.teks, fontFamily: t.font, fontSize: 12 },
    extraCssText:
      "border-radius:10px;box-shadow:0 8px 24px -12px rgba(15,23,42,.28);",
  };
}

/**
 * Isi tooltip seragam: judul tebal, lalu baris bertitik warna. `judul` dan
 * `baris[].label` di-escape; `nilai` diharapkan angka/teks terformat.
 */
export function isiTooltip(
  judul: string,
  baris: { warna: string; label: string; nilai: string }[],
  catatan?: string,
): string {
  const daftar = baris
    .map(
      (b) =>
        `<div style="display:flex;align-items:center;gap:8px;margin-top:4px">` +
        `<span style="width:8px;height:8px;border-radius:9999px;background:${b.warna}"></span>` +
        `<span style="flex:1">${escapeHtml(b.label)}</span>` +
        `<b style="font-variant-numeric:tabular-nums">${escapeHtml(b.nilai)}</b></div>`,
    )
    .join("");
  const kaki = catatan
    ? `<div style="margin-top:6px;opacity:.7;font-size:11px">${escapeHtml(catatan)}</div>`
    : "";
  return `<div style="min-width:140px"><div style="font-weight:600">${escapeHtml(judul)}</div>${daftar}${kaki}</div>`;
}

type GradienStop = { offset: number; color: string };
export interface Gradien {
  type: "linear";
  x: number;
  y: number;
  x2: number;
  y2: number;
  colorStops: GradienStop[];
}

/** Gradien linear dari triplet HSL: pekat di ujung batang, sedikit pudar di pangkal. */
export function gradienBatang(
  triplet: string,
  arah: "vertikal" | "horizontal",
): Gradien {
  const ujung = hslUntukECharts(triplet);
  const pangkal = hslUntukECharts(triplet, 0.72);
  return arah === "vertikal"
    ? { type: "linear", x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: ujung }, { offset: 1, color: pangkal }] }
    : { type: "linear", x: 0, y: 0, x2: 1, y2: 0, colorStops: [{ offset: 0, color: pangkal }, { offset: 1, color: ujung }] };
}

/** Format angka Indonesia (koma desimal) untuk label dan tooltip. */
export function fmtAngka(n: number, desimal = 0): string {
  return n.toLocaleString("id-ID", {
    minimumFractionDigits: desimal,
    maximumFractionDigits: desimal,
  });
}

/** Sudut ujung data batang (px): membulat di ujung data, persegi di garis dasar. */
export const RADIUS_UJUNG = 4;

/** Garis bantu: hairline solid satu langkah dari permukaan, tidak bersaing dengan data. */
export function garisBantu(t: ChartTokens) {
  return { lineStyle: { color: t.garis, width: 1, type: "solid" as const } };
}

/**
 * Garis referensi (rata-rata, kebutuhan, target): 1,5 px putus-putus dalam
 * warna teks sekunder, bukan warna seri, berujung nama dan angka.
 */
export function garisReferensi(
  t: ChartTokens,
  label: string,
  posisi: "end" | "insideEndTop" | "insideStartTop" = "end",
) {
  return {
    symbol: "none" as const,
    silent: true,
    lineStyle: { type: [6, 4] as number[], color: t.teksSekunder, width: 1.5 },
    label: { position: posisi, formatter: label, color: t.teksSekunder, fontSize: 11 },
  };
}
