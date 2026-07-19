"use client";

import { AppBreadcrumb } from "./app-breadcrumb";
import { NotificationBell } from "./notification-bell";
import type { NavItem } from "./nav-config";

/**
 * Desktop top navbar. Hidden on mobile.
 * Berisi breadcrumb wayfinding & lonceng notifikasi; search sengaja belum
 * ada sampai fiturnya benar-benar berfungsi.
 */
export function Topbar({ navItems, role }: { navItems: NavItem[]; role: string }) {
  return (
    <header className="sticky top-0 z-20 hidden h-16 items-center gap-4 border-b border-border bg-card/90 px-6 backdrop-blur-md lg:flex">
      <div className="flex min-w-0 items-center gap-2">
        <AppBreadcrumb navItems={navItems} />
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-2">
        <NotificationBell role={role} />
      </div>
    </header>
  );
}
