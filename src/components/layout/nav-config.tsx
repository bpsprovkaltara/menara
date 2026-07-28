import {
  LayoutDashboard,
  Users,
  ClipboardList,
  TrendingUp,
  ArrowLeftRight,
  UserCircle,
  Building2,
  CheckSquare,
  Award,
  Network,
  ShieldCheck,
  ScrollText,
  Activity,
  type LucideIcon,
} from "lucide-react";

/**
 * Serializable nav item passed from the Server layout to the Client sidebar.
 * `icon` is a string key (not the component) so the object stays serializable
 * across the Server→Client boundary; the sidebar maps it to the icon component.
 */
export type NavItem = {
  href: string;
  label: string;
  icon: NavIconKey;
  group: NavGroupKey;
};

export type NavGroupKey = "ringkasan" | "kepegawaian" | "proses" | "sistem";

/** Render order of sidebar sections. Empty sections are dropped per role. */
export const NAV_GROUPS: { key: NavGroupKey; title?: string }[] = [
  { key: "ringkasan" },
  { key: "kepegawaian", title: "Kepegawaian" },
  { key: "proses", title: "Proses" },
  { key: "sistem", title: "Sistem" },
];

export type NavIconKey =
  | "dashboard"
  | "pegawai"
  | "perencanaan"
  | "pak"
  | "mutasi"
  | "saya"
  | "unit-kerja"
  | "persetujuan"
  | "kandidat"
  | "abk"
  | "pengguna"
  | "audit"
  | "kesehatan";

export const NAV_ICONS: Record<NavIconKey, LucideIcon> = {
  dashboard: LayoutDashboard,
  pegawai: Users,
  perencanaan: ClipboardList,
  pak: TrendingUp,
  mutasi: ArrowLeftRight,
  saya: UserCircle,
  "unit-kerja": Building2,
  persetujuan: CheckSquare,
  kandidat: Award,
  abk: Network,
  pengguna: ShieldCheck,
  audit: ScrollText,
  kesehatan: Activity,
};
