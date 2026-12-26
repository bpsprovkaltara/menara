import type {
  AppSidebarNavGroup,
  AppSidebarNavItem,
} from "@/presentation/components/ui/app-sidebar";
import { pathTabLayanan } from "@/shared/constants/layanan";
import { NAV_GROUPS, NAV_ICONS, type NavIconKey, type NavItem } from "./nav-config";

export function buildSidebarGroups(items: readonly NavItem[]): AppSidebarNavGroup[] {
  return NAV_GROUPS.map(({ key, title }) => ({
    title,
    items: items
      .filter((item) => item.group === key)
      .map((item): AppSidebarNavItem => {
        const Icon = NAV_ICONS[item.icon];
        if (item.children && item.children.length > 0) {
          return {
            // ID induk dibedakan dari href anak pertama (Ringkasan / Tiket Saya)
            // agar `parentIdOf` dan state buka/tutup tidak bentrok.
            id: `group:${item.href}`,
            label: item.label,
            icon: <Icon aria-hidden />,
            children: item.children.map((child) => ({
              id: child.href,
              href: child.href,
              label: child.label,
            })),
          };
        }
        return {
          id: item.href,
          href: item.href,
          label: item.label,
          icon: <Icon aria-hidden />,
        };
      }),
  })).filter((group) => group.items.length > 0);
}

type MatchCandidate = {
  id: string;
  prefix: string;
  icon: NavIconKey;
  exactOnly?: boolean;
};

function collectMatchCandidates(items: readonly NavItem[]): MatchCandidate[] {
  const candidates: MatchCandidate[] = [];
  for (const item of items) {
    if (item.children && item.children.length > 0) {
      for (const child of item.children) {
        candidates.push({ id: child.href, prefix: child.href, icon: item.icon });
        for (const prefix of child.matchPrefixes ?? []) {
          candidates.push({ id: child.href, prefix, icon: item.icon });
        }
      }
    } else {
      candidates.push({
        id: item.href,
        prefix: item.href,
        icon: item.icon,
        exactOnly: item.href === "/dashboard",
      });
      for (const prefix of item.matchPrefixes ?? []) {
        candidates.push({ id: item.href, prefix, icon: item.icon });
      }
    }
  }
  return candidates;
}

function findBestCandidate(
  pathname: string,
  items: readonly NavItem[],
  dari?: string | null,
): MatchCandidate | undefined {
  const effectivePath = pathTabLayanan(pathname, dari ?? null);
  return collectMatchCandidates(items)
    .filter((candidate) =>
      candidate.exactOnly
        ? effectivePath === candidate.prefix
        : effectivePath === candidate.prefix ||
          effectivePath.startsWith(`${candidate.prefix}/`),
    )
    .sort((left, right) => right.prefix.length - left.prefix.length)[0];
}

/**
 * Menentukan `activeId` sidebar dari `pathname` saat ini (dan `?dari=` untuk
 * detail tiket Layanan). Mencocokkan sub-item beserta `matchPrefixes` dengan
 * aturan prefix terpanjang sehingga perpindahan lewat tautan konten halaman
 * utama selalu memindahkan sorotan aktif dan membuka induknya di sidebar.
 */
export function findActiveNavId(
  pathname: string,
  items: readonly NavItem[],
  dari?: string | null,
): string | undefined {
  return findBestCandidate(pathname, items, dari)?.id;
}

const SEGMENT_ICON_FALLBACK: Record<string, NavIconKey> = {
  dashboard: "dashboard",
  pegawai: "pegawai",
  "unit-kerja": "unitKerja",
  perencanaan: "perencanaan",
  "kenaikan-pangkat": "pak",
  mutasi: "mutasi",
  layanan: "layanan",
  kepala: "kepala",
  sistem: "sistem",
  saya: "saya",
};

/** Ikon bulat breadcrumb untuk pathname saat ini. */
export function findActiveIconKey(
  pathname: string,
  items: readonly NavItem[],
): NavIconKey {
  const matched = findBestCandidate(pathname, items);
  if (matched) return matched.icon;
  const firstSegment = pathname.split("/").filter(Boolean)[0] ?? "";
  return SEGMENT_ICON_FALLBACK[firstSegment] ?? "dashboard";
}

/** Cookie, bukan localStorage: layout membacanya di server sehingga render pertama sudah benar. */
export const SIDEBAR_COOKIE = "menara.sidebarCollapsed.v1";

export function parseStoredCollapsed(value: string | null): boolean {
  return value === "true";
}

export function serializeCollapsed(collapsed: boolean): string {
  return String(collapsed);
}
