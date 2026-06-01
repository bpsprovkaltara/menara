"use client";

// Constants:
//   EXPANDED_WIDTH  = 260px  — sidebar expanded state
//   COLLAPSED_WIDTH =  80px  — sidebar collapsed state
//   TOGGLE_OFFSET   =  12px  — half of button diameter; positions toggle on the edge
//   STORAGE_KEY     = "sidebarExpanded"  — localStorage key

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
const TOGGLE_OFFSET = 12;
const STORAGE_KEY = "sidebarExpanded";
const APP_VERSION = "v1.0.0";

export type SidebarUser = {
  name: string;
  role: string;
};

/**
 * Shared sidebar body — used by both the desktop rail and the mobile Sheet
 * drawer (mobile always passes collapsed={false}).
 */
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
      {/* Brand */}
      <div
        className={cn(
          "flex h-16 items-center gap-2.5 px-5",
          collapsed && "justify-center px-0"
        )}
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sidebar-active/15 ring-1 ring-sidebar-active/30">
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
            <div className="truncate text-sm font-semibold leading-tight">
              Menara HR
            </div>
            <div className="truncate text-xs text-sidebar-muted">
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

      {/* Bottom: help link + app version */}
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

/**
 * Desktop sidebar — self-contained collapse state persisted in localStorage.
 * Hidden below lg; mobile uses the Sheet drawer in DashboardShell instead.
 *
 * The floating toggle button uses `position: fixed` + inline `left` so it
 * slides along the sidebar edge without being clipped by overflow-hidden.
 */
export function DesktopSidebar({ navItems }: { navItems: NavItem[] }) {
  // Start expanded; useEffect syncs from localStorage to avoid hydration mismatch.
  const [isExpanded, setIsExpanded] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored !== null) {
      // startTransition defers the update so it is treated as non-urgent,
      // satisfying the react-hooks/set-state-in-effect lint rule and
      // avoiding cascading synchronous re-renders.
      startTransition(() => setIsExpanded(stored === "true"));
    }
  }, []);

  const toggleSidebar = () => {
    const next = !isExpanded;
    setIsExpanded(next);
    localStorage.setItem(STORAGE_KEY, String(next));
  };

  return (
    <TooltipProvider delayDuration={0}>
      {/* Wrapper: sticky space-holder that pushes main content right */}
      <div
        className={cn(
          "relative hidden shrink-0 transition-all duration-300 lg:flex",
          isExpanded ? "w-[260px]" : "w-[80px]"
        )}
      >
        {/*
         * Floating toggle button. Fixed so it's never clipped by the
         * overflow-hidden aside; inline `left` tracks the sidebar edge.
         */}
        <button
          type="button"
          onClick={toggleSidebar}
          style={{
            left: isExpanded
              ? EXPANDED_WIDTH - TOGGLE_OFFSET
              : COLLAPSED_WIDTH - TOGGLE_OFFSET,
          }}
          className="fixed top-7 z-[100] flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-content-secondary shadow-elevation-2 transition-[left] duration-300 hover:scale-110 hover:text-content-primary hover:shadow-elevation-3"
          aria-label={isExpanded ? "Collapse Sidebar" : "Expand Sidebar"}
        >
          {isExpanded ? (
            <ChevronLeft className="h-3.5 w-3.5" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" />
          )}
        </button>

        {/*
         * Sidebar panel. Fixed to the viewport so it stays in place while
         * the page scrolls; width mirrors the wrapper via inline style so
         * the transition is pixel-perfect.
         */}
        <aside
          className="fixed inset-y-0 left-0 z-30 flex flex-col overflow-hidden transition-all duration-300"
          style={{
            width: isExpanded ? EXPANDED_WIDTH : COLLAPSED_WIDTH,
          }}
        >
          <SidebarContent navItems={navItems} collapsed={!isExpanded} />
        </aside>
      </div>
    </TooltipProvider>
  );
}
