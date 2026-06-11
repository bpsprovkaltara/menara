"use client";

import { Search, Bell } from "lucide-react";
import {
  Input,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@bpsprovkaltara/design-system";

/**
 * Desktop top navbar. Hidden on mobile.
 * Features a search bar and a notification button at the far right.
 */
export function Topbar() {
  return (
    <header className="sticky top-0 z-20 hidden h-16 items-center justify-between gap-4 border-b border-border bg-card/90 px-6 backdrop-blur-md lg:flex">
      {/* Left — placeholder for breadcrumb or page context */}
      <div className="flex items-center gap-2">
        <span className="h-4 w-px bg-border" />
        <span className="text-xs text-content-tertiary tracking-wide uppercase font-medium select-none">
          Manajemen Terencana Kaltara
        </span>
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
