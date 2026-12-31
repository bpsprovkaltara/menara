import Link from "next/link";
import { ChevronRight, CircleCheck } from "lucide-react";
import type { TindakanItem } from "./dashboard-presenters";

/**
 * Hal yang menunggu dikerjakan, tiap baris menuju halamannya. Satu-satunya
 * bidang gelap di dashboard, jadi mata mendarat di sini setelah angka utama.
 */
export function PerluTindakan({ items, cakupan }: { items: TindakanItem[]; cakupan: string }) {
  return (
    <section
      aria-labelledby="dash-tindakan"
      className="flex flex-col rounded-2xl bg-[hsl(var(--navy-900))] px-3 pb-3 pt-5 text-white"
    >
      <div className="flex items-baseline justify-between gap-3 px-3 pb-2">
        {/* Warna eksplisit: base rule DS untuk h1..h6 mengalahkan warisan. */}
        <h2 id="dash-tindakan" className="text-[15px] font-semibold text-white">
          Perlu tindakan
        </h2>
        <p className="text-xs text-[hsl(var(--navy-200))]">{cakupan}</p>
      </div>
      {items.length === 0 ? (
        <p className="flex items-center gap-2 px-3 py-4 text-sm">
          <CircleCheck aria-hidden className="size-4 shrink-0 text-[hsl(var(--amber-400))]" />
          Tidak ada yang menunggu saat ini.
        </p>
      ) : (
        <ul className="grid flex-1 auto-rows-[minmax(60px,auto)] xl:auto-rows-[minmax(60px,120px)] divide-y divide-white/15">
          {items.map((item) => (
            <li key={item.key}>
              <Link
                href={item.href}
                className="grid h-full grid-cols-[2.75rem_minmax(0,1fr)_1rem] items-center gap-2.5 rounded-[10px] px-3 py-1.5 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[hsl(var(--amber-400))]"
              >
                <span className="text-right text-[26px] font-semibold leading-none tabular-nums text-[hsl(var(--amber-400))]">
                  {item.jumlah}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium leading-snug">{item.judul}</span>
                  {item.keterangan && (
                    <span className="block text-xs text-[hsl(var(--navy-200))]">{item.keterangan}</span>
                  )}
                </span>
                <ChevronRight aria-hidden className="size-4 text-[hsl(var(--navy-200))]" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
