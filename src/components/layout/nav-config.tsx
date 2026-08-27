import {
  LayoutDashboard,
  Users,
  UsersRound,
  ClipboardList,
  TrendingUp,
  ArrowLeftRight,
  UserCircle,
  CheckSquare,
  Award,
  Network,
  ShieldCheck,
  ScrollText,
  Activity,
  KeyRound,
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
  | "persetujuan"
  | "kandidat"
  | "abk"
  | "timKerja"
  | "pengguna"
  | "apiClient"
  | "audit"
  | "kesehatan";

export const NAV_ICONS: Record<NavIconKey, LucideIcon> = {
  dashboard: LayoutDashboard,
  pegawai: Users,
  perencanaan: ClipboardList,
  pak: TrendingUp,
  mutasi: ArrowLeftRight,
  saya: UserCircle,
  persetujuan: CheckSquare,
  kandidat: Award,
  abk: Network,
  timKerja: UsersRound,
  pengguna: ShieldCheck,
  apiClient: KeyRound,
  audit: ScrollText,
  kesehatan: Activity,
};
