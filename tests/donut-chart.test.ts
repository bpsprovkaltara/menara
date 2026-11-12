import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { buildDonutPieOption, type DonutSegment } from "../src/presentation/components/charts/donut-chart";

const RESOLVED_COLORS: Record<string, string> = {
  "--warm-accent": "hsl(24,58%,54%)",
  "--warm-cream": "hsl(38,42%,88%)",
};
const TRACK_COLOR = "rgba(255,255,255,0.12)";

function seriesOf(option: ReturnType<typeof buildDonutPieOption>) {
  const series = option.series;
  assert.ok(Array.isArray(series) && series.length === 1);
  return series[0] as {
    radius: unknown;
    data: { name: string; value: number; itemStyle: { color: string } }[];
  };
}

describe("buildDonutPieOption", () => {
  it("radius = [size/2 - strokeWidth, size/2]", () => {
    const option = buildDonutPieOption(
      [{ kode: "LK", jumlah: 6, colorVar: "--warm-accent" }],
      RESOLVED_COLORS,
      184,
      22,
      TRACK_COLOR,
    );
    assert.deepEqual(seriesOf(option).radius, [70, 92]);
  });

  it("innerRadius di-clamp ke 0 saat strokeWidth melebihi setengah size", () => {
    const option = buildDonutPieOption(
      [{ kode: "LK", jumlah: 1, colorVar: "--warm-accent" }],
      RESOLVED_COLORS,
      40,
      30,
      TRACK_COLOR,
    );
    assert.deepEqual(seriesOf(option).radius, [0, 20]);
  });

  it("data mengikuti urutan & warna segments (resolved dari colorVar)", () => {
    const segments: DonutSegment[] = [
      { kode: "LK", jumlah: 12, colorVar: "--warm-accent" },
      { kode: "PR", jumlah: 8, colorVar: "--warm-cream" },
    ];
    const option = buildDonutPieOption(segments, RESOLVED_COLORS, 184, 22, TRACK_COLOR);
    const data = seriesOf(option).data;
    assert.deepEqual(
      data.map((d) => [d.name, d.value, d.itemStyle.color]),
      [
        ["LK", 12, RESOLVED_COLORS["--warm-accent"]],
        ["PR", 8, RESOLVED_COLORS["--warm-cream"]],
      ],
    );
  });

  it("colorVar tak dikenal jatuh ke trackColor (defensif, bukan undefined)", () => {
    const option = buildDonutPieOption(
      [{ kode: "X", jumlah: 5, colorVar: "--tidak-ada" }],
      RESOLVED_COLORS,
      184,
      22,
      TRACK_COLOR,
    );
    assert.equal(seriesOf(option).data[0].itemStyle.color, TRACK_COLOR);
  });

  it("total 0 → satu slice tunggal berwarna trackColor mengisi penuh ring", () => {
    const segments: DonutSegment[] = [
      { kode: "LK", jumlah: 0, colorVar: "--warm-accent" },
      { kode: "PR", jumlah: 0, colorVar: "--warm-cream" },
    ];
    const option = buildDonutPieOption(segments, RESOLVED_COLORS, 184, 22, TRACK_COLOR);
    const data = seriesOf(option).data;
    assert.equal(data.length, 1);
    assert.equal(data[0].value, 1);
    assert.equal(data[0].itemStyle.color, TRACK_COLOR);
  });

  it("segments kosong (tanpa item) → sama seperti total 0", () => {
    const option = buildDonutPieOption([], RESOLVED_COLORS, 184, 22, TRACK_COLOR);
    assert.equal(seriesOf(option).data.length, 1);
  });
});
