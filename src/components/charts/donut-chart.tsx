import type { ReactNode } from "react";

export interface DonutSegment {
  kode: string;
  jumlah: number;
  /** CSS var token, mis. "--chart-1". */
  colorVar: string;
}

/**
 * Donut SVG murni — dua atau lebih segmen berbasis `stroke-dasharray`, warna
 * dari token `hsl(var(--chart-N))`. `strokeDasharray`/`strokeDashoffset`
 * bertransisi CSS 500ms sehingga ganti satker terasa hidup tanpa JS animasi.
 */
export function DonutChart({
  segments,
  size = 132,
  strokeWidth = 18,
  center,
  trackColor = "hsl(var(--border-default))",
}: {
  segments: DonutSegment[];
  size?: number;
  strokeWidth?: number;
  center?: ReactNode;
  /** Warna ring latar; override untuk background gelap (mis. hero navy). */
  trackColor?: string;
}) {
  const total = Math.max(1, segments.reduce((s, x) => s + x.jumlah, 0));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  // Prefix-sum fungsional (tanpa reassignment) untuk offset kumulatif tiap
  // segmen — n selalu kecil (2–5 kategori), O(n²) tidak masalah di sini.
  const fractions = segments.map((seg) => seg.jumlah / total);
  const arcs = segments.map((seg, i) => {
    const cursor = fractions.slice(0, i).reduce((a, b) => a + b, 0);
    const dash = fractions[i] * circumference;
    return { seg, dash, gap: circumference - dash, dashoffset: -cursor * circumference };
  });

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
        focusable="false"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        {arcs.map(({ seg, dash, gap, dashoffset }) => (
          <circle
            key={seg.kode}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={`hsl(var(${seg.colorVar}))`}
            strokeWidth={strokeWidth}
            strokeDasharray={`${dash} ${gap}`}
            strokeDashoffset={dashoffset}
            className="transition-[stroke-dasharray,stroke-dashoffset] duration-500 ease-out motion-reduce:transition-none"
          />
        ))}
      </svg>
      {center && (
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {center}
        </div>
      )}
    </div>
  );
}
