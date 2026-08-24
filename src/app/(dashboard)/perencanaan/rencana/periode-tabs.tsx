import Link from "next/link";
import { cn } from "@bpsprovkaltara/design-system";
import {
  labelPeriodeTab,
  urutkanPeriodeTabs,
  type PeriodeTabItem,
} from "@/shared/utils/periode";

/**
 * Switcher periode perencanaan — tab route bergaya `SectionTabs` (kotak
 * `rounded-lg bg-muted`, item aktif `bg-background shadow-sm`, link URL +
 * `aria-current="page"`). Beda bentuk dari chips agar tak tertukar dengan
 * deret chips satker di bawahnya: ini navigasi antar-halaman sibling, bukan
 * filter dalam satu halaman.
 *
 * Server component murni — `periodeTerpilihId` (periode yang sedang dilihat)
 * dan `periodeAktifId` (periode aktif menurut kalender) sudah diketahui
 * halaman, jadi tidak perlu `usePathName` seperti `SectionTabs` (config-statik).
 *
 * Dua jangkar berbeda:
 * - `periodeAktifId` → jangkar **urutan**: aktif selalu di posisi pertama,
 *   stabil saat admin membuka detail final/berikutnya.
 * - `periodeTerpilihId` → jangkar **highlight**: tab yang menyala = periode
 *   yang sedang dibuka (bukan periode aktif kalender).
 *
 * Link menuju URL detail polos (reset semua filter) — pindah periode = konteks
 * baru. Sufiks `· Final` menandai periode terfinalisasi (status bukan
 * warna-saja: lock membatasi aksi).
 */
export function PeriodeTabs({
  periodes,
  periodeAktifId,
  periodeTerpilihId,
  basePath,
}: {
  periodes: PeriodeTabItem[];
  periodeAktifId: string;
  periodeTerpilihId: string;
  /** Prefix rute detail, mis. `/perencanaan/rencana` — id periode di-append. */
  basePath: string;
}) {
  const urut = urutkanPeriodeTabs(periodes, periodeAktifId);

  return (
    <nav
      aria-label="Pilih periode perencanaan"
      className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-muted p-1 text-muted-foreground"
    >
      {urut.map((p) => {
        const aktif = p.id === periodeTerpilihId;
        const final = p.finalisasiPada !== null;
        return (
          <Link
            key={p.id}
            href={`${basePath}/${p.id}`}
            aria-current={aktif ? "page" : undefined}
            className={cn(
              "inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium tabular-nums leading-none transition-all",
              aktif
                ? "bg-background text-content-primary shadow-sm"
                : "hover:text-content-primary",
            )}
          >
            {labelPeriodeTab(p.tahun, p.semester)}
            {final && !aktif && (
              <span className="ml-1.5 text-xs font-normal text-muted-foreground/80">
                · Final
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
