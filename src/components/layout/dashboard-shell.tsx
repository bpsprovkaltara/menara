"use client";

import { useState } from "react";
import { MotionConfig } from "motion/react";
import { Menu, Bell } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@bpsprovkaltara/design-system";
import { DesktopSidebar, SidebarContent, type SidebarUser } from "./sidebar";
import { Topbar } from "./topbar";
import { AppBreadcrumb } from "./app-breadcrumb";
import { BreadcrumbLabelProvider } from "./breadcrumb-context";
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
    <MotionConfig reducedMotion="user">
      <BreadcrumbLabelProvider>
        <div className="flex h-screen overflow-hidden bg-surface-canvas">
          {/* Desktop rail — self-manages collapse via localStorage */}
          <DesktopSidebar user={user} navItems={navItems} />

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
                    user={user}
                    navItems={navItems}
                    collapsed={false}
                    onNavigate={() => setMobileOpen(false)}
                  />
                </SheetContent>
              </Sheet>
              {/* Mobile breadcrumb menggantikan teks statis "Menara HR" */}
              <div className="min-w-0 flex-1 overflow-hidden">
                <AppBreadcrumb navItems={navItems} />
              </div>
              <div className="ml-auto flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  aria-label="Notifikasi"
                  className="relative flex h-9 w-9 items-center justify-center rounded-full text-content-secondary transition-colors hover:bg-surface-sunken hover:text-content-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                >
                  <Bell className="h-5 w-5" />
                  <span className="absolute right-2.5 top-2.5 h-1.5 w-1.5 rounded-full bg-brand-primary" />
                </button>
              </div>
            </header>

            {/* Desktop top navbar */}
            <Topbar navItems={navItems} />

            {/* Main content */}
            <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
              {children}
            </main>
          </div>
        </div>
      </BreadcrumbLabelProvider>
    </MotionConfig>
  );
}

