import type { AppSidebarNavGroup } from "@bpsprovkaltara/design-system";
import { NAV_GROUPS, NAV_ICONS, type NavItem } from "./nav-config";

export function buildSidebarGroups(items: readonly NavItem[]): AppSidebarNavGroup[] {
  return NAV_GROUPS.map(({ key, title }) => ({
    title,
    items: items
      .filter((item) => item.group === key)
      .map((item) => {
        const Icon = NAV_ICONS[item.icon];
        return {
          id: item.href,
          href: item.href,
          label: item.label,
          icon: <Icon aria-hidden />,
        };
      }),
  })).filter((group) => group.items.length > 0);
}

export function findActiveNavId(
  pathname: string,
  items: readonly NavItem[],
): string | undefined {
  return items
    .filter((item) =>
      item.href === "/dashboard"
        ? pathname === item.href
        : pathname === item.href || pathname.startsWith(`${item.href}/`),
    )
    .sort((left, right) => right.href.length - left.href.length)[0]?.href;
}

export function parseStoredCollapsed(value: string | null): boolean {
  return value === null ? false : value !== "true";
}

export function serializeCollapsed(collapsed: boolean): string {
  return String(!collapsed);
}
