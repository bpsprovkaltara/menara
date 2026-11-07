import { SectionTabs } from "@/presentation/components/patterns/section-tabs";
import {
  labelPeriodeTab,
  urutkanPeriodeTabs,
  type PeriodeTabItem,
} from "@/shared/utils/periode";
import { renderNavLink } from "@/presentation/lib/ds-link";

/**
 * Switcher periode perencanaan — `SectionTabs` (navigasi sibling route).
 * Server component murni: highlight dari `periodeTerpilihId`, urutan dari
 * `periodeAktifId` (aktif selalu di posisi pertama).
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
    <SectionTabs
      label="Pilih periode perencanaan"
      pathname={`${basePath}/${periodeTerpilihId}`}
      renderLink={renderNavLink}
      tabs={urut.map((p) => {
        const final = p.finalisasiPada !== null;
        const selected = p.id === periodeTerpilihId;
        return {
          href: `${basePath}/${p.id}`,
          label:
            final && !selected
              ? `${labelPeriodeTab(p.tahun, p.semester)} · Final`
              : labelPeriodeTab(p.tahun, p.semester),
        };
      })}
    />
  );
}
