"use client";

import { ChevronDown, LogOut } from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  StatusBadge,
} from "@bpsprovkaltara/design-system";
import { signOutAction } from "@/app/actions/auth";
import type { SidebarUser } from "./sidebar";

/**
 * Profile + logout menu. Reused by the desktop top navbar and the mobile
 * header so the account controls are reachable at every breakpoint.
 */
export function UserMenu({ user }: { user: SidebarUser }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 text-content-primary outline-none transition-colors hover:bg-surface-sunken focus-visible:ring-2 focus-visible:ring-brand-primary"
        >
          <Avatar className="h-8 w-8">
            <AvatarFallback className="bg-brand-primary text-xs font-semibold text-white">
              {user.name.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <span className="hidden max-w-[10rem] truncate text-sm font-medium sm:block">
            {user.name}
          </span>
          <ChevronDown className="h-4 w-4 text-content-tertiary" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-60">
        <div className="px-2 py-1.5">
          <p className="truncate text-sm font-medium text-content-primary">
            {user.name}
          </p>
          <StatusBadge variant="secondary" className="mt-1 text-[10px]">
            {user.role}
          </StatusBadge>
        </div>
        <DropdownMenuSeparator />
        <form action={signOutAction}>
          <button
            type="submit"
            className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-content-secondary transition-colors hover:bg-surface-sunken hover:text-content-primary"
          >
            <LogOut className="h-4 w-4" />
            Keluar
          </button>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Desktop top navbar. Hidden on mobile (the mobile header carries the menu +
 * UserMenu instead). Profile and logout live at the far right.
 */
export function Topbar({ user }: { user: SidebarUser }) {
  return (
    <header className="sticky top-0 z-20 hidden h-16 items-center justify-between gap-3 border-b border-border bg-card/90 px-6 backdrop-blur-md lg:flex">
      {/* Left — placeholder for breadcrumb or page context */}
      <div className="flex items-center gap-2">
        <span className="h-4 w-px bg-border" />
        <span className="text-xs text-content-tertiary tracking-wide uppercase font-medium select-none">
          Sistem Manajemen Kepegawaian
        </span>
      </div>
      <UserMenu user={user} />
    </header>
  );
}
