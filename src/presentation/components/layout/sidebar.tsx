"use client";

import { LogOut, ShieldCheck } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  Avatar,
  AvatarFallback,
  cn,
} from "@bpsprovkaltara/design-system";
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
          {/* Harus fokusabel — tooltip di atas <div> tidak terjangkau keyboard. */}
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
                  "h-8 w-full rounded-lg px-2 text-xs font-medium transition-colors",
                  // Selaras dengan item nav aktif: alas terang tipis + teks putih.
                  // Amber sebagai alas teks hanya mencapai ~2:1 (gagal WCAG AA).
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

export function SidebarFooter({ user, collapsed }: { user: SidebarUser; collapsed: boolean }) {
  return (
    <div className={cn("flex flex-col gap-2", collapsed && "items-center")}>
      <RoleSwitcher user={user} collapsed={collapsed} />
      {collapsed ? (
        <div className="flex flex-col items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Avatar className="size-8 ring-1 ring-sidebar-active/40">
                <AvatarFallback className="bg-brand-primary text-[10px] font-semibold text-white">
                  {user.name.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
            </TooltipTrigger>
            <TooltipContent side="righr">{user.name}</TooltipContent>
          </Tooltip>
          <form action={signOutAction}>
            <button type="submit" aria-label="Keluar" className="flex size-8 items-center justify-center rounded-lg text-sidebar-muted hover:bg-sidebar-hover hover:text-white">
              <LogOut className="size-4" />
            </button>
          </form>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-white/5 p-2 ring-1 ring-white/10">
          <div className="flex min-w-0 items-center gap-2">
            <Avatar className="size-8 shrink-0">
              <AvatarFallback className="bg-brand-primary text-xs font-semibold text-white">
                {user.name.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-xs font-semibold text-white">{user.name}</p>
              <p className="truncate text-[10px] text-sidebar-muted/80">{user.role}</p>
            </div>
          </div>
          <form action={signOutAction}>
            <button type="submit" aria-label="Keluar" className="flex size-8 items-center justify-center rounded-lg text-sidebar-muted hover:bg-white/10 hover:text-white">
              <LogOut className="size-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
