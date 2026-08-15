"use client";

import { startTransition, useEffect, useMemo, useState } from "react";
import { MotionConfig } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AppShell } from "@bpsprovkaltara/design-system";
import { SidebarFooter, type SidebarUser } from "./sidebar";
import { NotificationBell } from "./notification-bell";
import { AppBreadcrumb } from "./app-breadcrumb";
import { GlobalSearch } from "./global-search";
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
  if (compact) {
    return (
      <Image
        src="/logos/menara_sms.svg"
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
          topbarStart={<GlobalSearch navItems={navItems} role={user.role} />}
          topbarEnd={<NotificationBell role={user.role} />}
          mainClassName="menara-main-scroll overflow-x-hidden p-4 sm:p-6 lg:p-8"
        >
          {/* Breadcrumb hidup di area konten, bukan topbar: di sini ia punya
              lebar untuk wrap alih-alih dipotong setinggi header. */}
          <AppBreadcrumb navItems={navItems} role={user.role} />
          {children}
        </AppShell>
      </BreadcrumbLabelProvider>
    </MotionConfig>
  );
}
