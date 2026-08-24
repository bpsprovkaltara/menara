import type { ReactNode } from "react";
import { auth } from "@/infrastructure/auth";
import { SectionTabs } from "@/components/ui/section-tabs";
import { resolveSectionTabsForGroup } from "@/components/layout/section-tab-config";

/**
 * Sub-nav lokal (bukan gate authz — tiap page tetap requirePageRole sendiri
 * dengan role list yang bisa beda per page). Filter tab di sini murni
 * presentasi: sembunyikan tab yang bakal langsung redirect kalau diklik.
 * Role dibaca dari JWT session (bukan refetch DB) — cukup buat tampilan,
 * enforcement sesungguhnya tetap di guard tiap page.
 */
export default async function PerencanaanLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await auth();
  const role = session?.user.role;
  const { label, tabs } = resolveSectionTabsForGroup("perencanaan", role);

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
