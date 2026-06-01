"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@bpsprovkaltara/design-system";
import { DesktopSidebar, SidebarContent, type SidebarUser } from "./sidebar";
import { Topbar, UserMenu } from "./topbar";
import type { NavItem } from "./nav-config";

export function DashboardShell({
  user,
  navItems,
  children,
}: {
  user: SidebarUser;
  navItems: NavItem[];
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden bg-surface-canvas">
      {/* Desktop rail — self-manages collapse via localStorage */}
      <DesktopSidebar navItems={navItems} />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar (hidden on lg+) */}
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-card px-4 lg:hidden">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                aria-label="Buka menu"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-content-secondary transition-colors hover:bg-surface-sunken hover:text-content-primary"
              >
                <Menu className="h-5 w-5" />
              </button>
            </SheetTrigger>
            <SheetContent
              side="left"
              showCloseButton={false}
              className="w-[260px] border-0 p-0"
            >
              <SheetTitle className="sr-only">Navigasi</SheetTitle>
              <SidebarContent
                navItems={navItems}
                collapsed={false}
                onNavigate={() => setMobileOpen(false)}
              />
            </SheetContent>
          </Sheet>
          <span className="text-sm font-semibold text-content-primary">
            Menara HR
          </span>
          <div className="ml-auto">
            <UserMenu user={user} />
          </div>
        </header>

        {/* Desktop top navbar */}
        <Topbar user={user} />

        {/* Main content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
