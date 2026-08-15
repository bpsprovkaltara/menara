import type { ReactNode } from "react";
import { auth } from "@/infrastructure/auth";
import { SectionTabs } from "@/components/ui/section-tabs";
import { resolveSectionTabsForGroup } from "@/components/layout/section-tab-config";

/**
 * Route group `(kepegawaian)` — tidak muncul di URL, jadi /pegawai dan
 * /unit-kerja tetap di path aslinya sambil berbagi satu strip tab.
 *
 * Sub-nav lokal — lihat catatan di perencanaan/layout.tsx: ini bukan gate
 * authz, tiap page tetap requirePageRole sendiri.
 */
export default async function KepegawaianLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await auth();
  const role = session?.user.role;
  const { label, tabs } = resolveSectionTabsForGroup("kepegawaian", role);

  return (
    <>
      {tabs.length > 1 && (
        <div className="mb-6">
          <SectionTabs tabs={tabs} label={label} />
        </div>
      )}
      {children}
    </>
  );
}
