import { redirect } from "next/navigation";
import { auth } from "@/infrastructure/auth";
import { AdminRole } from "@/generated/prisma/client";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import type { NavItem, NavIconKey } from "@/components/layout/nav-config";

const HR_ROLES = [AdminRole.SUPER_ADMIN, AdminRole.HR_ADMIN, AdminRole.HR_VIEWER];

type NavDef = {
  href: string;
  label: string;
  icon: NavIconKey;
  roles: AdminRole[] | null;
};

const NAV_DEFS: NavDef[] = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard", roles: null },
  { href: "/pegawai", label: "Pegawai", icon: "pegawai", roles: null },
  { href: "/perencanaan", label: "Perencanaan", icon: "perencanaan", roles: HR_ROLES },
  { href: "/kenaikan-pangkat", label: "Kenaikan Pangkat", icon: "pak", roles: HR_ROLES },
  { href: "/mutasi", label: "Mutasi", icon: "mutasi", roles: HR_ROLES },
  { href: "/saya", label: "Data Saya", icon: "saya", roles: [AdminRole.EMPLOYEE] },
];

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session) {
    redirect("/login");
  }

  const role = session.user.role;

  // Role filtering stays server-side; only serializable nav data crosses to the
  // client sidebar (importing Prisma enums into a Client Component would pull
  // node:module into the browser bundle).
  const navItems: NavItem[] = NAV_DEFS.filter(
    (item) => item.roles === null || item.roles.includes(role)
  ).map(({ href, label, icon }) => ({ href, label, icon }));

  return (
    <DashboardShell
      user={{ name: session.user.name ?? "Pengguna", role }}
      navItems={navItems}
    >
      {children}
    </DashboardShell>
  );
}
