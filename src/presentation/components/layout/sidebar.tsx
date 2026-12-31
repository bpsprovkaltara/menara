"use client";

import { SidebarAccount } from "@/presentation/components/ui/sidebar-account";
import { switchRoleAction } from "@/app/actions/auth";

export type SidebarUser = {
  name: string;
  role: string;
  roles: string[];
};

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Superadmin",
  ADMIN: "Admin",
  KEPALA: "Kepala",
  PEGAWAI: "Pegawai",
};

async function switchRole(role: string) {
  const form = new FormData();
  form.set("role", role);
  // Berakhir dengan redirect ke beranda peran baru.
  await switchRoleAction(form);
}

export function SidebarFooter({ user, collapsed }: { user: SidebarUser; collapsed: boolean }) {
  return (
    <SidebarAccount
      name={user.name}
      roles={user.roles.map((role) => ({ value: role, label: ROLE_LABELS[role] ?? role }))}
      activeRole={user.role}
      roleLabel={ROLE_LABELS[user.role] ?? user.role}
      onRoleChange={switchRole}
      signOutHref="/auth/sso/logout"
      collapsed={collapsed}
    />
  );
}
