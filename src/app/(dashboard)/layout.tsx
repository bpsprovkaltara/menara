import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/infrastructure/auth";
import { AdminRole } from "@/generated/prisma/client";
import { Button, StatusBadge } from "@bpsprovkaltara/design-system";

const HR_ROLES = [AdminRole.SUPER_ADMIN, AdminRole.HR_ADMIN, AdminRole.HR_VIEWER];

const NAV_LINKS = [
  { href: "/dashboard", label: "Dashboard", roles: null },
  { href: "/pegawai", label: "Pegawai", roles: null },
  { href: "/perencanaan", label: "Perencanaan", roles: HR_ROLES },
  { href: "/pak", label: "PAK", roles: HR_ROLES },
  { href: "/mutasi", label: "Mutasi", roles: HR_ROLES },
  { href: "/saya", label: "Data Saya", roles: [AdminRole.EMPLOYEE] },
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

  return (
    <div className="min-h-screen bg-background">
      <nav className="flex items-center justify-between border-b border-border bg-card px-6 py-3">
        <div className="flex items-center gap-2">
          <span className="mr-4 text-lg font-semibold text-foreground">
            Menara HR
          </span>
          {NAV_LINKS.filter(
            (link) =>
              link.roles === null || (link.roles as AdminRole[]).includes(role)
          ).map((link) => (
            <Button key={link.href} variant="ghost" size="sm" asChild>
              <Link href={link.href}>{link.label}</Link>
            </Button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground">
            {session.user.name}
          </span>
          <StatusBadge variant="secondary">{session.user.role}</StatusBadge>
          <form action="/api/auth/signout" method="POST">
            <Button type="submit" variant="ghost" size="sm">
              Keluar
            </Button>
          </form>
        </div>
      </nav>
      <main className="p-6">{children}</main>
    </div>
  );
}
