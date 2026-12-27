/** Jumlah pegawai yang diproyeksikan naik per jenjang, terbanyak dulu. */
export function ringkasJenjang(
  baris: ReadonlyArray<{ jenjangNama: string | null }>,
): { jenjang: string; jumlah: number }[] {
  const hitung = new Map<string, number>();
  for (const b of baris) {
    const kunci = b.jenjangNama ?? "Tanpa jenjang";
    hitung.set(kunci, (hitung.get(kunci) ?? 0) + 1);
  }
  return [...hitung.entries()]
    .map(([jenjang, jumlah]) => ({ jenjang, jumlah }))
    .sort((a, b) => b.jumlah - a.jumlah || a.jenjang.localeCompare(b.jenjang));
}

/**
 * Daftar meter jenjang: nama, batang tipis satu hue, dan angka per baris,
 * batang sejajar terhadap jenjang terbanyak. Server Component.
 */
export function KomposisiJenjang({ baris }: { baris: ReadonlyArray<{ jenjangNama: string | null }> }) {
  const data = ringkasJenjang(baris);
  if (data.length === 0) return null;
  const puncak = Math.max(...data.map((d) => d.jumlah));

  return (
    <div className="mt-5 border-t border-border-subtle pt-4">
      <p className="text-xs font-medium text-content-secondary">Menurut jenjang</p>
      <ul className="mt-2 flex list-none flex-col gap-2 p-0 [&>li]:m-0">
        {data.map((d) => (
          <li key={d.jenjang} className="grid grid-cols-[7.5rem_1fr_2rem] items-center gap-3 text-xs">
            <span className="truncate text-content-secondary">{d.jenjang}</span>
            <span className="h-2 overflow-hidden rounded-full bg-surface-sunken">
              <span
                className="block h-full rounded-full bg-chart-1"
                style={{ width: `${Math.max(4, (d.jumlah / puncak) * 100)}%` }}
              />
            </span>
            <span className="text-right font-semibold tabular-nums text-content-primary">{d.jumlah}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
