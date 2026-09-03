import type { ReactNode } from "react";
import { auth } from "@/infrastructure/auth";
import { buildNavItemsForRole } from "@/presentation/components/layout/nav-config";
import { ModuleNav } from "@/presentation/components/layout/module-nav";

/**
 * Segmen ini tidak punya tab bar — `ModuleNav` tetap dipakai (tabs `[]`)
 * supaya icon bulat + breadcrumb tetap konsisten dengan segmen lain.
 */
export default async function DashboardSegmentLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await auth();
  const role = session?.user.role;
  const navItems = buildNavItemsForRole(role);

  return (
    <>
      <ModuleNav tabs={[]} label="" navItems={navItems} role={role} icon="dashboard" />
      {children}
    </>
  );
}
