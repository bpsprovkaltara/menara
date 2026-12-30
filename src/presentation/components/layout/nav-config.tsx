import {
  LayoutDashboard,
  Users,
  Building2,
  ClipboardCheck,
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
  MessageCircleWarning,
  Crown,
  Settings,
  MessagesSquare,
  type LucideIcon,
} from "lucide-react";
import { AppRole } from "@/generated/prisma/enums";
import { tabLayanan } from "@/shared/constants/layanan";

/** Sub-item satu tingkat di dalam item induk sidebar (modul proses). */
export type NavChild = {
  href: string;
  label: string;
  /** Prefix tambahan yang tetap menyalakan sub-item ini (mis. /perencanaan/formasi -> Peta Jabatan). */
  matchPrefixes?: string[];
};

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
  /** Bila ada, item ini menjadi tombol disclosure di sidebar dengan sub-item satu tingkat. */
  children?: NavChild[];
  /** Prefix tambahan yang menyalakan item tanpa anak ini (mis. /perencanaan/pemetaan-nama -> Referensi ABK). */
  matchPrefixes?: string[];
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
  | "unitKerja"
  | "statusData"
  | "perencanaan"
  | "pak"
  | "mutasi"
  | "saya"
  | "persetujuan"
  | "kandidat"
  | "abk"
  | "pengguna"
  | "apiClient"
  | "pesanWa"
  | "audit"
  | "kesehatan"
  | "kepala"
  | "sistem"
  | "layanan";

/**
 * Dipakai sidebar (via `icon` string di `NavItem`) DAN `AppBreadcrumb` (icon
 * bulat di atas halaman) — satu peta, satu sumber kebenaran. `kepala` dan
 * `sistem` dipakai juga sebagai identitas segmen breadcrumb.
 */
export const NAV_ICONS: Record<NavIconKey, LucideIcon> = {
  dashboard: LayoutDashboard,
  pegawai: Users,
  unitKerja: Building2,
  statusData: ClipboardCheck,
  perencanaan: ClipboardList,
  pak: TrendingUp,
  mutasi: ArrowLeftRight,
  saya: UserCircle,
  persetujuan: CheckSquare,
  kandidat: Award,
  abk: Network,
  pengguna: ShieldCheck,
  apiClient: KeyRound,
  pesanWa: MessageCircleWarning,
  audit: ScrollText,
  kesehatan: Activity,
  kepala: Crown,
  sistem: Settings,
  layanan: MessagesSquare,
};

const HR_ROLES = [AppRole.SUPER_ADMIN, AppRole.ADMIN];
const DASHBOARD_ROLES = [AppRole.SUPER_ADMIN, AppRole.ADMIN, AppRole.KEPALA];
const KEPALA_ONLY = [AppRole.KEPALA];
const SUPERADMIN_ONLY = [AppRole.SUPER_ADMIN];

type NavChildDef = NavChild & {
  roles: AppRole[] | null;
};

type NavDef = {
  href: string;
  label: string;
  icon: NavIconKey;
  group: NavGroupKey;
  roles: AppRole[] | null;
  children?: NavChildDef[];
  matchPrefixes?: string[];
};

const NAV_DEFS: NavDef[] = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard", group: "ringkasan", roles: DASHBOARD_ROLES },

  // K3: Kepegawaian tetap sejajar (tidak bertingkat).
  { href: "/pegawai", label: "Pegawai", icon: "pegawai", group: "kepegawaian", roles: HR_ROLES },
  { href: "/unit-kerja", label: "Unit Kerja", icon: "unitKerja", group: "kepegawaian", roles: HR_ROLES },
  { href: "/pegawai/status-data", label: "Status Data", icon: "statusData", group: "kepegawaian", roles: HR_ROLES },
  { href: "/kepala/pegawai", label: "Pegawai Unit", icon: "pegawai", group: "kepegawaian", roles: KEPALA_ONLY },
  { href: "/saya", label: "Data Saya", icon: "saya", group: "kepegawaian", roles: [AppRole.PEGAWAI] },
  { href: "/layanan", label: "Layanan Kepegawaian", icon: "layanan", group: "kepegawaian", roles: null },

  // Modul proses: bertingkat satu level lewat `children`.
  {
    href: "/perencanaan",
    label: "Perencanaan",
    icon: "perencanaan",
    group: "proses",
    roles: DASHBOARD_ROLES,
    // Tiga menu mengikuti urutan kerja: cek kondisi → isi kursi → rencanakan.
    // Halaman persiapan data (katalog, pemetaan nama, import) ada di Sistem ›
    // Referensi ABK. Tab di tiap halaman menghubungkan halaman saudara
    // (lihat `perencanaan/tab-perencanaan.ts`).
    children: [
      { href: "/perencanaan", label: "Kondisi Formasi", roles: HR_ROLES },
      // KEPALA membaca kondisi unitnya sendiri (scoped) di /kepala/abk.
      {
        href: "/kepala/abk",
        label: "Kondisi Formasi",
        matchPrefixes: ["/perencanaan/antrean"],
        roles: KEPALA_ONLY,
      },
      {
        href: "/perencanaan/peta-jabatan",
        label: "Formasi & Penempatan",
        matchPrefixes: ["/perencanaan/formasi", "/perencanaan/penempatan", "/perencanaan/antrean"],
        roles: HR_ROLES,
      },
      {
        href: "/perencanaan/rencana",
        label: "Rencana & Proyeksi",
        matchPrefixes: ["/perencanaan/proyeksi"],
        roles: DASHBOARD_ROLES,
      },
    ],
  },
  {
    href: "/kenaikan-pangkat",
    label: "Kenaikan Pangkat",
    icon: "pak",
    group: "proses",
    roles: HR_ROLES,
    children: [
      { href: "/kenaikan-pangkat", label: "Ringkasan", roles: HR_ROLES },
      { href: "/kenaikan-pangkat/pegawai", label: "Data per Pegawai", roles: HR_ROLES },
      { href: "/kenaikan-pangkat/periode", label: "Master Periode", roles: HR_ROLES },
      { href: "/kenaikan-pangkat/usulan", label: "Usulan KP", roles: HR_ROLES },
    ],
  },
  {
    href: "/mutasi",
    label: "Mutasi & Tugas Belajar",
    icon: "mutasi",
    group: "proses",
    roles: HR_ROLES,
    children: [
      { href: "/mutasi", label: "Ringkasan", roles: HR_ROLES },
      { href: "/mutasi/pegawai", label: "Profil per Pegawai", roles: HR_ROLES },
    ],
  },
  { href: "/kepala/persetujuan", label: "Persetujuan", icon: "persetujuan", group: "proses", roles: KEPALA_ONLY },
  { href: "/kepala/kandidat", label: "Kandidat Mutasi & TB", icon: "kandidat", group: "proses", roles: KEPALA_ONLY },

  // Sistem
  {
    href: "/perencanaan/jabatan",
    label: "Referensi ABK",
    icon: "abk",
    group: "sistem",
    matchPrefixes: ["/perencanaan/pemetaan-nama"],
    roles: HR_ROLES,
  },
  { href: "/sistem/sinkronisasi-tim", label: "Sinkronisasi Tim", icon: "sistem", group: "sistem", roles: HR_ROLES },
  { href: "/sistem/pengguna", label: "Kelola Pengguna", icon: "pengguna", group: "sistem", roles: SUPERADMIN_ONLY },
  { href: "/sistem/api-client", label: "API Client", icon: "apiClient", group: "sistem", roles: SUPERADMIN_ONLY },
  { href: "/sistem/pesan-wa", label: "WhatsApp Gagal", icon: "pesanWa", group: "sistem", roles: SUPERADMIN_ONLY },
  { href: "/sistem/audit", label: "Log Audit", icon: "audit", group: "sistem", roles: SUPERADMIN_ONLY },
  { href: "/sistem/kesehatan", label: "Kesehatan Sistem", icon: "kesehatan", group: "sistem", roles: SUPERADMIN_ONLY },
];

function roleAllowed(roles: AppRole[] | null, role: AppRole | undefined): boolean {
  return roles === null || (!!role && roles.includes(role));
}

export type BuildNavOptions = {
  /** True bila pengguna adalah petugas layanan aktif atau ADMIN provinsi yang punya akses Antrean. */
  bolehAntrean?: boolean;
};

/**
 * Satu sumber kebenaran navigasi — difilter per role di Server Component
 * `(dashboard)/layout.tsx` lalu dipakai bersama oleh sidebar, pencarian
 * global, dan breadcrumb.
 */
export function buildNavItemsForRole(
  role: AppRole | undefined,
  options?: BuildNavOptions,
): NavItem[] {
  const bolehKelolaPetugas = role === AppRole.SUPER_ADMIN || role === AppRole.ADMIN;
  const layananSubItems = tabLayanan({
    bolehAntrean: Boolean(options?.bolehAntrean),
    bolehKelolaPetugas,
  });

  const result: NavItem[] = [];

  for (const def of NAV_DEFS) {
    if (!roleAllowed(def.roles, role)) continue;

    if (def.href === "/layanan") {
      result.push({
        href: def.href,
        label: def.label,
        icon: def.icon,
        group: def.group,
        ...(layananSubItems.length > 1
          ? { children: layananSubItems.map(({ href, label }) => ({ href, label })) }
          : {}),
      });
      continue;
    }

    if (def.children) {
      const children: NavChild[] = def.children
        .filter((child) => roleAllowed(child.roles, role))
        .map(({ href, label, matchPrefixes }) => ({
          href,
          label,
          ...(matchPrefixes ? { matchPrefixes } : {}),
        }));
      if (children.length === 0) continue;
      result.push({
        href: def.href,
        label: def.label,
        icon: def.icon,
        group: def.group,
        children,
      });
      continue;
    }

    result.push({
      href: def.href,
      label: def.label,
      icon: def.icon,
      group: def.group,
      ...(def.matchPrefixes ? { matchPrefixes: def.matchPrefixes } : {}),
    });
  }

  return result;
}
