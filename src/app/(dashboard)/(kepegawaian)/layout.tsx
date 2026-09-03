import type { ReactNode } from "react";
import { auth } from "@/infrastructure/auth";
import { resolveSectionTabsForGroup } from "@/presentation/components/layout/section-tab-config";
import { buildNavItemsForRole } from "@/presentation/components/layout/nav-config";
import { ModuleNav } from "@/presentation/components/layout/module-nav";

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
  const navItems = buildNavItemsForRole(role);

  return (
    <>
      <ModuleNav tabs={tabs} label={label} navItems={navItems} role={role} icon="pegawai" />
      {children}
    </>
  );
}
