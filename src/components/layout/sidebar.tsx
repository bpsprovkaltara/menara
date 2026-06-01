"use client";

import { useState, useEffect, startTransition } from "react";
import { ChevronLeft, ChevronRight, HelpCircle } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  cn,
} from "@bpsprovkaltara/design-system";
import { SidebarNav } from "./sidebar-nav";
import type { NavItem } from "./nav-config";

const EXPANDED_WIDTH = 260;
const COLLAPSED_WIDTH = 80;
// Navbar height = 64px (h-16). Toggle button diameter = 24px.
// top = (64 - 24) / 2 = 20px  → button is vertically centered in the navbar.
// left = sidebarWidth - 12px  → button straddles the sidebar right edge.
const TOGGLE_TOP = 20;
const TOGGLE_HALF = 12; // half of 24px button
const STORAGE_KEY = "sidebarExpanded";
const APP_VERSION = "v1.0.0";

export type SidebarUser = {
  name: string;
  role: string;
};

export function SidebarContent({
  navItems,
  collapsed,
  onNavigate,
}: {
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
          collapsed && "justify-center px-0"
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
              Menara HR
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
          "border-t border-white/10 p-3",
          collapsed && "flex flex-col items-center"
        )}
      >
        {collapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <a
                href="/bantuan"
                onClick={onNavigate}
                aria-label="Bantuan"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-sidebar-muted transition-colors hover:bg-sidebar-hover hover:text-sidebar-foreground"
              >
                <HelpCircle className="h-5 w-5" />
              </a>
            </TooltipTrigger>
            <TooltipContent side="right">Bantuan</TooltipContent>
          </Tooltip>
        ) : (
          <>
            <a
              href="/bantuan"
              onClick={onNavigate}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-sidebar-muted transition-colors hover:bg-sidebar-hover hover:text-sidebar-foreground"
            >
              <HelpCircle className="h-5 w-5 shrink-0" />
              Bantuan
            </a>
            <p className="px-3 pt-1.5 text-[10px] text-sidebar-muted">
              {APP_VERSION}
            </p>
          </>
        )}
      </div>
    </div>
  );
}

export function DesktopSidebar({ navItems }: { navItems: NavItem[] }) {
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
          isExpanded ? "w-[260px]" : "w-[80px]"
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
          <SidebarContent navItems={navItems} collapsed={!isExpanded} />
        </aside>
      </div>
    </TooltipProvider>
  );
}
