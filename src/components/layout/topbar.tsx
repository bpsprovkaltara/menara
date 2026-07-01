"use client";

import { Search, Bell } from "lucide-react";
import {
  Input,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@bpsprovkaltara/design-system";
import { AppBreadcrumb } from "./app-breadcrumb";
import type { NavItem } from "./nav-config";

/**
 * Desktop top navbar. Hidden on mobile.
 * Left slot: breadcrumb (AppBreadcrumb). Right: search + notification.
 */
export function Topbar({ navItems }: { navItems: NavItem[] }) {
  return (
    <header className="sticky top-0 z-20 hidden h-16 items-center justify-between gap-4 border-b border-border bg-card/90 px-6 backdrop-blur-md lg:flex">
      {/* Left — breadcrumb wayfinding */}
      <div className="flex min-w-0 items-center gap-2">
        <AppBreadcrumb navItems={navItems} />
      </div>

      {/* Right — Search and Notification */}
      <div className="flex items-center gap-4">
        {/* Kolom Pencarian */}
        <div className="relative w-64 xl:w-80">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-tertiary pointer-events-none" />
          <Input
            type="search"
            placeholder="Cari pegawai, dokumen, dll..."
            className="h-9 w-full pl-9 pr-4 text-xs bg-surface-sunken border-none shadow-none placeholder:text-content-tertiary focus-visible:ring-1 focus-visible:ring-brand-primary"
          />
        </div>

        {/* Tombol Notifikasi */}
        <TooltipProvider delayDuration={0}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label="Notifikasi"
                className="relative flex h-9 w-9 items-center justify-center rounded-full text-content-secondary transition-colors hover:bg-surface-sunken hover:text-content-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                <Bell className="h-5 w-5" />
                <span className="absolute right-2.5 top-2.5 h-1.5 w-1.5 rounded-full bg-brand-primary" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Notifikasi</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    </header>
  );
}
