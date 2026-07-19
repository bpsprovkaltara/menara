"use client";

import { AppBreadcrumb } from "./app-breadcrumb";
import type { NavItem } from "./nav-config";

/**
 * Desktop top navbar. Hidden on mobile.
 * Berisi breadcrumb wayfinding; search & notifikasi sengaja belum ada
 * sampai fiturnya benar-benar berfungsi.
 */
export function Topbar({ navItems }: { navItems: NavItem[] }) {
  return (
    <header className="sticky top-0 z-20 hidden h-16 items-center gap-4 border-b border-border bg-card/90 px-6 backdrop-blur-md lg:flex">
      <div className="flex min-w-0 items-center gap-2">
        <AppBreadcrumb navItems={navItems} />
      </div>
    </header>
  );
}
