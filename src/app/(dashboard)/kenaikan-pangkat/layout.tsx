import type { ReactNode } from "react";
import { auth } from "@/infrastructure/auth";
import { SectionTabs } from "@/components/ui/section-tabs";
import { resolveSectionTabsForGroup } from "@/components/layout/section-tab-config";

/**
 * Sub-nav lokal — lihat catatan di perencanaan/layout.tsx. Filter tab di
 * sini murni presentasi; authz asli tetap di requirePageRole tiap page.
 */
export default async function KenaikanPangkatLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await auth();
  const role = session?.user.role;
  const { label, tabs } = resolveSectionTabsForGroup("kenaikan-pangkat", role);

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
