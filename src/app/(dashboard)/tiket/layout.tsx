import type { ReactNode } from "react";
import { auth } from "@/infrastructure/auth";
import { buildNavItemsForRole } from "@/presentation/components/layout/nav-config";
import { ModuleNav } from "@/presentation/components/layout/module-nav";

/**
 * Sub-nav lokal modul Tiket: hanya breadcrumb (ikon + label) di atas judul
 * halaman, sama seperti Perencanaan. Tiket tidak punya sub-tab, jadi `tabs`
 * kosong. Bukan gate authz — tiap page tetap requirePageRole sendiri.
 */
export default async function TiketLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await auth();
  const role = session?.user.role;
  const navItems = buildNavItemsForRole(role);

  return (
    <>
      <ModuleNav tabs={[]} label="Tiket" navItems={navItems} role={role} icon="tiket" />
      {children}
    </>
  );
}
