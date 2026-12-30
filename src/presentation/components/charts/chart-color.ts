/**
 * Konversi token warna CSS ke string warna zrender. Modul murni (tanpa
 * ECharts/React) supaya builder option grafik bisa diuji tanpa DOM.
 */

/** Baca token warna CSS (mis. "--chart-1") saat mount → triplet HSL mentah ("H S% L%"). */
export function readChartColorVar(cssVar: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(cssVar).trim();
}

/**
 * Triplet token ("211 58% 24%") → string warna yang dimengerti zrender.
 * Parser warna zrender/ECharts HANYA menerima sintaks koma
 * (`hsl(211,58%,24%)` / `hsla(...)`), sintaks spasi CSS modern menghasilkan
 * `undefined` dan warna jatuh ke palet default.
 */
export function hslUntukECharts(triplet: string, alpha = 1): string {
  const koma = triplet.split(/\s+/).join(",");
  return alpha >= 1 ? `hsl(${koma})` : `hsla(${koma},${alpha})`;
}
