import type { ReactNode } from "react";
import { auth } from "@/infrastructure/auth";
import { resolveSectionTabsForGroup } from "@/presentation/components/layout/section-tab-config";
import { buildNavItemsForRole } from "@/presentation/components/layout/nav-config";
import { ModuleNav } from "@/presentation/components/layout/module-nav";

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
  const navItems = buildNavItemsForRole(role);

  return (
    <>
      <ModuleNav tabs={tabs} label={label} navItems={navItems} role={role} icon="perencanaan" />
      {children}
    </>
  );
}
