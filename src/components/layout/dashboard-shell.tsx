"use client";

import { startTransition, useEffect, useMemo, useState } from "react";
import { MotionConfig } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AppShell } from "@bpsprovkaltara/design-system";
import { SidebarFooter, type SidebarUser } from "./sidebar";
import { NotificationBell } from "./notification-bell";
import { AppBreadcrumb } from "./app-breadcrumb";
import { BreadcrumbLabelProvider } from "./breadcrumb-context";
import type { NavItem } from "./nav-config";
import {
  buildSidebarGroups,
  findActiveNavId,
  parseStoredCollapsed,
  serializeCollapsed,
} from "./dashboard-shell-helpers";

const STORAGE_KEY = "menara.sidebarCollapsed.v1";

function MenaraLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sidebar-active/20 text-sidebar-active ring-1 ring-sidebar-active/40">
        <span className="text-sm font-bold">M</span>
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="truncate text-sm font-semibold text-white">Menara</div>
          <div className="truncate text-[11px] text-sidebar-muted">BPS Kaltara</div>
        </div>
      )}
    </div>
  );
}

export function DashboardShell({
  user,
  navItems,
  children,
}: {
  user: SidebarUser;
  navItems: NavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const groups = useMemo(() => buildSidebarGroups(navItems), [navItems]);

  useEffect(() => {
    startTransition(() => setCollapsed(parseStoredCollapsed(localStorage.getItem(STORAGE_KEY))));
  }, []);

  function handleCollapsedChange(next: boolean) {
    setCollapsed(next);
    localStorage.setItem(STORAGE_KEY, serializeCollapsed(next));
  }

  return (
    <MotionConfig reducedMotion="user">
      <BreadcrumbLabelProvider>
        <AppShell
          groups={groups}
          activeId={findActiveNavId(pathname, navItems)}
          collapsed={collapsed}
          onCollapsedChange={handleCollapsedChange}
          renderLink={(item, content) => <Link href={item.href ?? "#"}>{content}</Link>}
          logo={<MenaraLogo />}
          collapsedLogo={<MenaraLogo compact />}
          sidebarFooter={<SidebarFooter user={user} collapsed={collapsed} />}
          mobileSidebarFooter={<SidebarFooter user={user} collapsed={false} />}
          desktopBreakpoint="md"
          topbarStart={<AppBreadcrumb navItems={navItems} />}
          topbarEnd={<NotificationBell role={user.role} />}
          mainClassName="menara-main-scroll overflow-x-hidden p-4 sm:p-6 lg:p-8"
        >
          {children}
        </AppShell>
      </BreadcrumbLabelProvider>
    </MotionConfig>
  );
}
