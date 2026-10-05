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
  Crown,
  Settings,
  Ticket,
  type LucideIcon,
} from "lucide-react";
import { AppRole } from "@/generated/prisma/enums";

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
  | "kesehatan"
  | "kepala"
  | "sistem"
  | "tiket";

/**
 * Dipakai sidebar (via `icon` string di `NavItem`) DAN `ModuleNav` (icon
 * bulat breadcrumb tiap route-group `layout.tsx`) — satu peta, satu sumber
 * kebenaran. `kepala` dan `sistem` di sini murni identitas segmen breadcrumb
 * (kedua area itu tidak punya satu entri sidebar tunggal untuk diacu).
 */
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
  kepala: Crown,
  sistem: Settings,
  tiket: Ticket,
};

const HR_ROLES = [AppRole.SUPER_ADMIN, AppRole.ADMIN];
const DASHBOARD_ROLES = [AppRole.SUPER_ADMIN, AppRole.ADMIN, AppRole.KEPALA];
const KEPALA_ONLY = [AppRole.KEPALA];
const SUPERADMIN_ONLY = [AppRole.SUPER_ADMIN];
// Tiket: PEGAWAI & KEPALA membuat tiket, ADMIN/SUPER_ADMIN menanganinya —
// jadi keempat role perlu melihat menunya (isi yang tampil di dalam halaman
// tetap disaring per-role oleh use case ListTiket/GetTiket).
const TIKET_ROLES = [
  AppRole.SUPER_ADMIN,
  AppRole.ADMIN,
  AppRole.KEPALA,
  AppRole.PEGAWAI,
];

type NavDef = {
  href: string;
  label: string;
  icon: NavIconKey;
  group: NavGroupKey;
  roles: AppRole[] | null;
};

const NAV_DEFS: NavDef[] = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard", group: "ringkasan", roles: DASHBOARD_ROLES },
  // /unit-kerja dan /pegawai/status-data tidak punya entri sendiri: keduanya
  // dicapai lewat strip tab di (kepegawaian)/layout.tsx, sama seperti
  // sub-halaman Perencanaan.
  { href: "/pegawai", label: "Pegawai", icon: "pegawai", group: "kepegawaian", roles: HR_ROLES },
  { href: "/tim-kerja", label: "Tim Kerja", icon: "timKerja", group: "kepegawaian", roles: DASHBOARD_ROLES },
  { href: "/tiket", label: "Tiket", icon: "tiket", group: "proses", roles: TIKET_ROLES },
  { href: "/perencanaan", label: "Perencanaan", icon: "perencanaan", group: "proses", roles: HR_ROLES },
  { href: "/kenaikan-pangkat", label: "Kenaikan Pangkat", icon: "pak", group: "proses", roles: HR_ROLES },
  { href: "/mutasi", label: "Mutasi & Tugas Belajar", icon: "mutasi", group: "proses", roles: HR_ROLES },
  { href: "/kepala/pegawai", label: "Pegawai Unit", icon: "pegawai", group: "kepegawaian", roles: KEPALA_ONLY },
  { href: "/kepala/persetujuan", label: "Persetujuan", icon: "persetujuan", group: "proses", roles: KEPALA_ONLY },
  { href: "/kepala/kandidat", label: "Kandidat Mutasi & TB", icon: "kandidat", group: "proses", roles: KEPALA_ONLY },
  { href: "/kepala/abk", label: "Kondisi ABK", icon: "abk", group: "proses", roles: KEPALA_ONLY },
  { href: "/saya", label: "Data Saya", icon: "saya", group: "kepegawaian", roles: [AppRole.PEGAWAI] },
  { href: "/sistem/pengguna", label: "Kelola Pengguna", icon: "pengguna", group: "sistem", roles: SUPERADMIN_ONLY },
  { href: "/sistem/api-client", label: "API Client", icon: "apiClient", group: "sistem", roles: SUPERADMIN_ONLY },
  { href: "/sistem/audit", label: "Log Audit", icon: "audit", group: "sistem", roles: SUPERADMIN_ONLY },
  { href: "/sistem/kesehatan", label: "Kesehatan Sistem", icon: "kesehatan", group: "sistem", roles: SUPERADMIN_ONLY },
];

/**
 * Nav item yang lolos filter role — satu sumber kebenaran dipakai baik oleh
 * sidebar (`(dashboard)/layout.tsx`) maupun label breadcrumb top-level
 * (`module-nav.tsx`, dipanggil tiap route-group `layout.tsx`), supaya
 * keduanya tidak bisa saling berbeda.
 */
export function buildNavItemsForRole(role: AppRole | undefined): NavItem[] {
  return NAV_DEFS.filter((item) => item.roles === null || (!!role && item.roles.includes(role))).map(
    ({ href, label, icon, group }) => ({ href, label, icon, group })
  );
}
