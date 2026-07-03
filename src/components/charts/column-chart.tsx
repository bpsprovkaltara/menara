export interface ColumnDatum {
  kode: string;
  label: string;
  jumlah: number;
  /** Highlight bucket terbesar (mis. kelompok usia dominan) dengan warna accent. */
  highlight?: boolean;
}

/**
 * Column chart SVG/div — rounded top, nilai di atas bar, tinggi bertransisi
 * CSS 500ms saat data ganti (switch satker). Warna dari token chart.
 */
export function ColumnChart({
  data,
  maxHeight = 128,
}: {
  data: ColumnDatum[];
  maxHeight?: number;
}) {
  const max = Math.max(1, ...data.map((d) => d.jumlah));

  return (
    <div className="flex items-end gap-3" style={{ height: maxHeight + 32 }}>
      {data.map((d) => {
        const heightPx = Math.max((d.jumlah / max) * maxHeight, 3);
        return (
          <div
            key={d.kode}
            className="flex flex-1 flex-col items-center justify-end gap-1.5"
          >
            <span className="text-xs font-semibold tabular-nums text-content-primary">
              {d.jumlah}
            </span>
            <div
              className="w-full rounded-t-lg transition-[height] duration-500 ease-out"
              style={{
                height: heightPx,
                // Kategori kosong dirender abu netral, bukan warna data —
                // batang 0 tidak boleh terbaca seolah bernilai.
                backgroundColor:
                  d.jumlah === 0
                    ? "hsl(var(--border-default))"
                    : `hsl(var(${d.highlight ? "--chart-2" : "--chart-1"}))`,
              }}
            />
            <span className="truncate text-[11px] text-content-tertiary">
              {d.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
