import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/infrastructure/auth";
import { DashboardShell } from "@/presentation/components/layout/dashboard-shell";
import { parseStoredCollapsed, SIDEBAR_COOKIE } from "@/presentation/components/layout/dashboard-shell-helpers";
import { buildNavItemsForRole } from "@/presentation/components/layout/nav-config";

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
  const navItems = buildNavItemsForRole(role);

  return (
    <DashboardShell
      user={{
        name: session.user.name ?? "Pengguna",
        role,
        roles: session.user.roles,
      }}
      navItems={navItems}
      initialCollapsed={parseStoredCollapsed((await cookies()).get(SIDEBAR_COOKIE)?.value ?? null)}
    >
      {children}
    </DashboardShell>
  );
}
