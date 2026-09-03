import type { ReactNode } from "react";
import { auth } from "@/infrastructure/auth";
import { resolveSectionTabsForGroup } from "@/presentation/components/layout/section-tab-config";
import { buildNavItemsForRole } from "@/presentation/components/layout/nav-config";
import { ModuleNav } from "@/presentation/components/layout/module-nav";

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
  const navItems = buildNavItemsForRole(role);

  return (
    <>
      <ModuleNav tabs={tabs} label={label} navItems={navItems} role={role} icon="pak" />
      {children}
    </>
  );
}
