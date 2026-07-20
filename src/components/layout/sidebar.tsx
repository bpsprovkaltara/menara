"use client";

import { useState, useEffect, startTransition } from "react";
import { ChevronLeft, ChevronRight, LogOut, ShieldCheck } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  Avatar,
  AvatarFallback,
  cn,
} from "@bpsprovkaltara/design-system";
import { SidebarNav } from "./sidebar-nav";
import type { NavItem } from "./nav-config";
import { signOutAction, switchRoleAction } from "@/app/actions/auth";

const EXPANDED_WIDTH = 260;
const COLLAPSED_WIDTH = 80;
// Navbar height = 64px (h-16). Toggle button diameter = 24px.
// top = 64 − 12 = 52px → button sits on the bottom border of the topbar (sudut L).
// left = sidebarWidth - 12px  → button straddles the sidebar right edge.
const TOGGLE_TOP = 52;
const TOGGLE_HALF = 12; // half of 24px button
const STORAGE_KEY = "sidebarExpanded";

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
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sidebar-active/10 text-sidebar-active ring-1 ring-sidebar-active/30">
            <ShieldCheck className="h-4 w-4" />
          </div>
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
                  active
                    ? "bg-sidebar-active text-white"
                    : "text-sidebar-muted hover:bg-white/10 hover:text-white"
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
            <TooltipContent side="right">{user.name}</TooltipContent>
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

export function SidebarContent({
  user,
  navItems,
  collapsed,
  onNavigate,
}: {
  user: SidebarUser;
  navItems: NavItem[];
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      {/* Brand — subtle top gradient to add depth */}
      <div
        className={cn(
          "relative flex h-16 shrink-0 items-center gap-2.5 px-5",
          "after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-white/8",
          collapsed && "justify-center px-0",
        )}
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sidebar-active/20 ring-1 ring-sidebar-active/40 shadow-sm">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-sidebar-active"
          >
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
          </svg>
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold leading-tight text-white">
              Menara
            </div>
            <div className="truncate text-[11px] text-sidebar-muted/80 tracking-wide">
              BPS Kaltara
            </div>
          </div>
        )}
      </div>

      {/* Nav */}
      <div className="flex-1 overflow-y-auto py-4">
        <SidebarNav
          items={navItems}
          collapsed={collapsed}
          onNavigate={onNavigate}
        />
      </div>

      {/* Bottom */}
      <div
        className={cn(
          "border-t border-white/10 p-3 flex flex-col gap-2",
          collapsed && "items-center",
        )}
      >
        <RoleSwitcher user={user} collapsed={collapsed} />

        {/* User info and Logout */}
        {collapsed ? (
          <div className="flex flex-col items-center gap-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sidebar-active/20 ring-1 ring-sidebar-active/40">
                  <Avatar className="h-7 w-7">
                    <AvatarFallback className="bg-brand-primary text-[10px] font-semibold text-white">
                      {user.name.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                </div>
              </TooltipTrigger>
              <TooltipContent side="right">
                <p className="font-semibold text-sm">{user.name}</p>
                <p className="text-[10px] text-sidebar-muted">{user.role}</p>
              </TooltipContent>
            </Tooltip>
            <form action={signOutAction}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="submit"
                    aria-label="Keluar"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-sidebar-muted transition-colors hover:bg-sidebar-hover hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sidebar-ring"
                  >
                    <LogOut className="h-4.5 w-4.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">Keluar</TooltipContent>
              </Tooltip>
            </form>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-white/5 p-2 ring-1 ring-white/10">
            <div className="flex items-center gap-2 min-w-0">
              <Avatar className="h-8 w-8 shrink-0">
                <AvatarFallback className="bg-brand-primary text-xs font-semibold text-white">
                  {user.name.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 leading-tight">
                <p className="truncate text-xs font-semibold text-white">
                  {user.name}
                </p>
                <p className="truncate text-[10px] text-sidebar-muted/80">
                  {user.role}
                </p>
              </div>
            </div>
            <form action={signOutAction}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="submit"
                    aria-label="Keluar"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-sidebar-muted transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sidebar-ring"
                  >
                    <LogOut className="h-4.5 w-4.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top">Keluar</TooltipContent>
              </Tooltip>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

export function DesktopSidebar({
  user,
  navItems,
}: {
  user: SidebarUser;
  navItems: NavItem[];
}) {
  const [isExpanded, setIsExpanded] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored !== null) {
      startTransition(() => setIsExpanded(stored === "true"));
    }
  }, []);

  const toggleSidebar = () => {
    const next = !isExpanded;
    setIsExpanded(next);
    localStorage.setItem(STORAGE_KEY, String(next));
  };

  const sidebarWidth = isExpanded ? EXPANDED_WIDTH : COLLAPSED_WIDTH;

  return (
    <TooltipProvider delayDuration={0}>
      <div
        className={cn(
          "relative hidden shrink-0 transition-all duration-300 lg:flex",
          isExpanded ? "w-[260px]" : "w-[80px]",
        )}
      >
        {/* Toggle button — straddles the sidebar right edge, vertically
            centered within the h-16 navbar. Uses fixed positioning so it
            is never clipped by the sidebar's overflow-hidden. */}
        <button
          type="button"
          onClick={toggleSidebar}
          style={{
            top: TOGGLE_TOP,
            left: sidebarWidth - TOGGLE_HALF,
          }}
          className="fixed z-[100] flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card text-content-secondary shadow-md transition-[left,box-shadow] duration-300 hover:border-sidebar-ring/40 hover:bg-card hover:text-sidebar-ring hover:shadow-[0_0_0_3px_hsl(var(--sidebar-ring)/0.15),0_2px_8px_hsl(0_0%_0%/0.12)]"
          aria-label={isExpanded ? "Collapse sidebar" : "Expand sidebar"}
        >
          {isExpanded ? (
            <ChevronLeft className="h-3 w-3" />
          ) : (
            <ChevronRight className="h-3 w-3" />
          )}
        </button>

        <aside
          className="fixed inset-y-0 left-0 z-30 flex flex-col overflow-hidden transition-all duration-300"
          style={{ width: sidebarWidth }}
        >
          <SidebarContent
            user={user}
            navItems={navItems}
            collapsed={!isExpanded}
          />
        </aside>
      </div>
    </TooltipProvider>
  );
}
