"use client";

import { useCallback, useMemo, useState } from "react";
import { MotionConfig } from "motion/react";
import Image from "next/image";
import { usePathname, useSearchParams } from "next/navigation";
import { AppShell } from "@/presentation/components/ui/app-shell";
import { renderNavLink } from "@/presentation/lib/ds-link";
import { SidebarFooter, type SidebarUser } from "./sidebar";
import { NotificationBell } from "./notification-bell";
import { GlobalSearch } from "./global-search";
import { BreadcrumbLabelProvider } from "./breadcrumb-context";
import { AppBreadcrumb } from "./app-breadcrumb";
import { RoutePendingProvider } from "./route-pending";
import type { NavItem } from "./nav-config";
import { buildSidebarGroups, findActiveNavId, serializeCollapsed, SIDEBAR_COOKIE } from "./dashboard-shell-helpers";


function MenaraLogo({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <Image
        src="/logos/menara_sm_latar_gelap.svg"
        alt="Menara"
        width={29}
        height={36}
        unoptimized
        className="shrink-0"
      />
    );
  }

  return (
    <Image
      src="/logos/menara_lg_latar_gelap.svg"
      alt="Menara — BPS Kalimantan Utara"
      width={95}
      height={32}
      unoptimized
      className="max-w-full"
    />
  );
}

export function DashboardShell({
  user,
  navItems,
  initialCollapsed,
  children,
}: {
  user: SidebarUser;
  navItems: NavItem[];
  initialCollapsed: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const dari = searchParams.get("dari");
  const [collapsed, setCollapsedState] = useState(initialCollapsed);
  const setCollapsed = useCallback((next: boolean) => {
    setCollapsedState(next);
    document.cookie = `${SIDEBAR_COOKIE}=${serializeCollapsed(next)}; path=/; max-age=31536000; samesite=lax`;
  }, []);
  const groups = useMemo(() => buildSidebarGroups(navItems), [navItems]);

  return (
    <MotionConfig reducedMotion="user">
      <RoutePendingProvider>
        <BreadcrumbLabelProvider>
          <AppShell
            groups={groups}
            activeId={findActiveNavId(pathname, navItems, dari)}
            collapsed={collapsed}
            onCollapsedChange={setCollapsed}
            renderLink={renderNavLink}
            logo={<MenaraLogo />}
            collapsedLogo={<MenaraLogo compact />}
            sidebarFooter={<SidebarFooter user={user} collapsed={collapsed} />}
            mobileSidebarFooter={<SidebarFooter user={user} collapsed={false} />}
            desktopBreakpoint="md"
            topbarStart={<GlobalSearch navItems={navItems} role={user.role} />}
            topbarEnd={<NotificationBell role={user.role} />}
            mainClassName="menara-main-scroll overflow-x-hidden p-4 sm:p-6 lg:p-8"
          >
            <AppBreadcrumb navItems={navItems} />
            {children}
          </AppShell>
        </BreadcrumbLabelProvider>
      </RoutePendingProvider>
    </MotionConfig>
  );
}
