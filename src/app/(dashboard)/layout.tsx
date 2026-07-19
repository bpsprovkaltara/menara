import { redirect } from "next/navigation";
import { auth } from "@/infrastructure/auth";
import { AppRole } from "@/generated/prisma/client";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import type { NavItem, NavIconKey } from "@/components/layout/nav-config";

const HR_ROLES = [AppRole.SUPER_ADMIN, AppRole.ADMIN];
const DASHBOARD_ROLES = [AppRole.SUPER_ADMIN, AppRole.ADMIN, AppRole.KEPALA];
const KEPALA_ONLY = [AppRole.KEPALA];
const SUPERADMIN_ONLY = [AppRole.SUPER_ADMIN];

type NavDef = {
  href: string;
  label: string;
  icon: NavIconKey;
  roles: AppRole[] | null;
};

const NAV_DEFS: NavDef[] = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard", roles: DASHBOARD_ROLES },
  { href: "/pegawai", label: "Pegawai", icon: "pegawai", roles: HR_ROLES },
  { href: "/perencanaan", label: "Perencanaan", icon: "perencanaan", roles: HR_ROLES },
  { href: "/kenaikan-pangkat", label: "Kenaikan Pangkat", icon: "pak", roles: HR_ROLES },
  { href: "/mutasi", label: "Mutasi & Tugas Belajar", icon: "mutasi", roles: HR_ROLES },
  { href: "/unit-kerja", label: "Unit Kerja", icon: "unit-kerja", roles: HR_ROLES },
  { href: "/kepala/persetujuan", label: "Persetujuan", icon: "persetujuan", roles: KEPALA_ONLY },
  { href: "/kepala/pegawai", label: "Pegawai Unit", icon: "pegawai", roles: KEPALA_ONLY },
  { href: "/kepala/kandidat", label: "Kandidat Mutasi & TB", icon: "kandidat", roles: KEPALA_ONLY },
  { href: "/kepala/abk", label: "Kondisi ABK", icon: "abk", roles: KEPALA_ONLY },
  { href: "/sistem/pengguna", label: "Kelola Pengguna", icon: "pengguna", roles: SUPERADMIN_ONLY },
  { href: "/sistem/audit", label: "Log Audit", icon: "audit", roles: SUPERADMIN_ONLY },
  { href: "/sistem/kesehatan", label: "Kesehatan Sistem", icon: "kesehatan", roles: SUPERADMIN_ONLY },
  { href: "/saya", label: "Data Saya", icon: "saya", roles: [AppRole.PEGAWAI] },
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
      user={{
        name: session.user.name ?? "Pengguna",
        role,
        roles: session.user.roles,
      }}
      navItems={navItems}
    >
      {children}
    </DashboardShell>
  );
}
