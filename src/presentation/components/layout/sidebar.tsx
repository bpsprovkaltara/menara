"use client";

import { LogOut, ShieldCheck } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/presentation/components/ui/tooltip";
import { SidebarAccount } from "@/presentation/components/ui/sidebar-account";
import { cn } from "@/presentation/lib/utils";
import { signOutAction, switchRoleAction } from "@/app/actions/auth";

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

export function RoleSwitcher({ user, collapsed }: { user: SidebarUser; collapsed: boolean }) {
  if (user.roles.length <= 1) return null;

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label="Profil aktif"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-sidebar-active/10 text-sidebar-active ring-1 ring-sidebar-active/30"
          >
            <ShieldCheck className="h-4 w-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="right">
          <div className="space-y-1">
            <p className="text-xs font-semibold">Profil aktif</p>
            <p className="text-[11px] text-sidebar-muted">
              {ROLE_LABELS[user.role] ?? user.role}
            </p>
          </div>
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <div className="rounded-xl bg-white/5 p-2 ring-1 ring-white/10">
      <div className="mb-1.5 flex items-center gap-1.5 px-1 text-[10px] font-medium uppercase tracking-wide text-sidebar-muted/80">
        <ShieldCheck className="h-3.5 w-3.5" />
        Profil
      </div>
      <div className="grid grid-cols-2 gap-1">
        {user.roles.map((role) => {
          const active = role === user.role;
          return (
            <form key={role} action={switchRoleAction}>
              <input type="hidden" name="role" value={role} />
              <button
                type="submit"
                disabled={active}
                className={cn(
                  "h-8 w-full rounded-lg px-2 text-xs font-medium transition-colors duration-fast ease-out",
                  active
                    ? "bg-white/10 text-white ring-1 ring-sidebar-active/50"
                    : "text-sidebar-muted hover:bg-white/[0.06] hover:text-white"
                )}
              >
                {ROLE_LABELS[role] ?? role}
              </button>
            </form>
          );
        })}
      </div>
    </div>
  );
}

function LogoutButton({ className }: { className?: string }) {
  return (
    <form action={signOutAction}>
      <button
        type="submit"
        aria-label="Keluar"
        className={cn(
          "flex size-8 items-center justify-center rounded-lg text-sidebar-muted transition-[color,background-color,transform] duration-fast ease-out hover:bg-white/10 hover:text-white active:scale-95",
          className
        )}
      >
        <LogOut className="size-4" />
      </button>
    </form>
  );
}

export function SidebarFooter({ user, collapsed }: { user: SidebarUser; collapsed: boolean }) {
  return (
    <SidebarAccount
      name={user.name}
      roleLabel={ROLE_LABELS[user.role] ?? user.role}
      initials={user.name.charAt(0)}
      collapsed={collapsed}
      leading={<RoleSwitcher user={user} collapsed={collapsed} />}
      actions={<LogoutButton />}
      collapsedActions={<LogoutButton />}
    />
  );
}
