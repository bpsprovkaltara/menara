import { redirect } from "next/navigation";
import { auth } from "@/infrastructure/auth";
import { AppRole } from "@/generated/prisma/client";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import type { NavItem, NavIconKey, NavGroupKey } from "@/components/layout/nav-config";

const HR_ROLES = [AppRole.SUPER_ADMIN, AppRole.ADMIN];
const DASHBOARD_ROLES = [AppRole.SUPER_ADMIN, AppRole.ADMIN, AppRole.KEPALA];
const KEPALA_ONLY = [AppRole.KEPALA];
const SUPERADMIN_ONLY = [AppRole.SUPER_ADMIN];

type NavDef = {
  href: string;
  label: string;
  icon: NavIconKey;
  group: NavGroupKey;
  roles: AppRole[] | null;
};

const NAV_DEFS: NavDef[] = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard", group: "ringkasan", roles: DASHBOARD_ROLES },
  // /unit-kerja dan /pegawai/status-data tidak punya entri sendiri: keduanya
  // dicapai lewat strip tab di (kepegawaian)/layout.tsx, sama seperti
  // sub-halaman Perencanaan.
  { href: "/pegawai", label: "Pegawai", icon: "pegawai", group: "kepegawaian", roles: HR_ROLES },
  { href: "/tim-kerja", label: "Tim Kerja", icon: "timKerja", group: "kepegawaian", roles: DASHBOARD_ROLES },
  { href: "/perencanaan", label: "Perencanaan", icon: "perencanaan", group: "proses", roles: HR_ROLES },
  { href: "/kenaikan-pangkat", label: "Kenaikan Pangkat", icon: "pak", group: "proses", roles: HR_ROLES },
  { href: "/mutasi", label: "Mutasi & Tugas Belajar", icon: "mutasi", group: "proses", roles: HR_ROLES },
  { href: "/kepala/pegawai", label: "Pegawai Unit", icon: "pegawai", group: "kepegawaian", roles: KEPALA_ONLY },
  { href: "/kepala/persetujuan", label: "Persetujuan", icon: "persetujuan", group: "proses", roles: KEPALA_ONLY },
  { href: "/kepala/kandidat", label: "Kandidat Mutasi & TB", icon: "kandidat", group: "proses", roles: KEPALA_ONLY },
  { href: "/kepala/abk", label: "Kondisi ABK", icon: "abk", group: "proses", roles: KEPALA_ONLY },
  { href: "/saya", label: "Data Saya", icon: "saya", group: "kepegawaian", roles: [AppRole.PEGAWAI] },
  { href: "/sistem/pengguna", label: "Kelola Pengguna", icon: "pengguna", group: "sistem", roles: SUPERADMIN_ONLY },
  { href: "/sistem/api-client", label: "API Client", icon: "apiClient", group: "sistem", roles: SUPERADMIN_ONLY },
  { href: "/sistem/audit", label: "Log Audit", icon: "audit", group: "sistem", roles: SUPERADMIN_ONLY },
  { href: "/sistem/kesehatan", label: "Kesehatan Sistem", icon: "kesehatan", group: "sistem", roles: SUPERADMIN_ONLY },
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
  ).map(({ href, label, icon, group }) => ({ href, label, icon, group }));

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
