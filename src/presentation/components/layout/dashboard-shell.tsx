"use client";

import { useMemo } from "react";
import { MotionConfig } from "motion/react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { AppShell } from "@/presentation/components/ui/app-shell";
import {
  usePersistedCollapsed,
} from "@/presentation/hooks/use-persisted-collapsed";
import { renderNavLink } from "@/presentation/lib/ds-link";
import { SidebarFooter, type SidebarUser } from "./sidebar";
import { NotificationBell } from "./notification-bell";
import { GlobalSearch } from "./global-search";
import { BreadcrumbLabelProvider } from "./breadcrumb-context";
import type { NavItem } from "./nav-config";
import { buildSidebarGroups, findActiveNavId } from "./dashboard-shell-helpers";

const STORAGE_KEY = "menara.sidebarCollapsed.v1";

function MenaraLogo({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <Image
        src="/logos/menara_sm.svg"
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
      src="/logos/menara_lg.svg"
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
  children,
}: {
  user: SidebarUser;
  navItems: NavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = usePersistedCollapsed(STORAGE_KEY);
  const groups = useMemo(() => buildSidebarGroups(navItems), [navItems]);

  return (
    <MotionConfig reducedMotion="user">
      <BreadcrumbLabelProvider>
        <AppShell
          groups={groups}
          activeId={findActiveNavId(pathname, navItems)}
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
          {children}
        </AppShell>
      </BreadcrumbLabelProvider>
    </MotionConfig>
  );
}
