// Type-only: `module-nav.tsx` yang mengonsumsi file ini adalah client
// component, jadi impor nilai `AppRole` akan menyeret runtime Prisma ke bundle
// browser dan Turbopack gagal ("does not support external modules: node:module").
// `AppRole` adalah union literal string, jadi literal di bawah tetap terketik.
import type { AppRole } from "@/generated/prisma/client";
import {
  type SectionTab,
} from "@/presentation/components/patterns/section-tabs";

const HR_ROLES: AppRole[] = ["SUPER_ADMIN", "ADMIN"];

export type SectionTabGroupKey =
  | "kepegawaian"
  | "kenaikan-pangkat"
  | "mutasi"
  | "perencanaan";

export type SectionTabGroup = {
  key: SectionTabGroupKey;
  label: string;
  tabs: (SectionTab & { roles: AppRole[]; hideBreadcrumbOnMatch?: boolean })[];
};

/**
 * Satu sumber kebenaran untuk strip tab tiap route group. Sebelumnya
 * `ALL_TABS` diduplikasi persis di empat `layout.tsx` — dipindah ke sini
 * supaya breadcrumb (yang butuh tahu "apakah path ini sudah jadi tab") dan
 * layout (yang butuh tahu "tab apa saja untuk grup ini") berbagi data yang
 * sama.
 */
export const SECTION_TAB_GROUPS: SectionTabGroup[] = [
  {
    key: "kepegawaian",
    label: "Navigasi Kepegawaian",
    tabs: [
      { href: "/pegawai", label: "Pegawai", roles: HR_ROLES },
      { href: "/unit-kerja", label: "Unit Kerja", roles: HR_ROLES },
      { href: "/tim-kerja", label: "Tim Kerja", roles: ["SUPER_ADMIN", "ADMIN", "KEPALA"] },
      { href: "/tim-kerja/jabatan-penugasan", label: "Jabatan Penugasan", roles: HR_ROLES },
      { href: "/petugas-layanan", label: "Petugas Layanan", roles: HR_ROLES },
      { href: "/pegawai/status-data", label: "Status Data", roles: HR_ROLES },
    ],
  },
  {
    key: "kenaikan-pangkat",
    label: "Navigasi Kenaikan Pangkat",
    tabs: [
      { href: "/kenaikan-pangkat", label: "Ringkasan", roles: HR_ROLES },
      {
        href: "/kenaikan-pangkat/pegawai",
        label: "Data per Pegawai",
        roles: HR_ROLES,
      },
      {
        href: "/kenaikan-pangkat/periode",
        label: "Master Periode",
        roles: HR_ROLES,
      },
      { href: "/kenaikan-pangkat/usulan", label: "Usulan KP", roles: HR_ROLES },
    ],
  },
  {
    key: "mutasi",
    label: "Navigasi Mutasi & Tugas Belajar",
    tabs: [
      { href: "/mutasi", label: "Ringkasan", roles: HR_ROLES },
      { href: "/mutasi/pegawai", label: "Profil per Pegawai", roles: HR_ROLES },
    ],
  },
  {
    key: "perencanaan",
    label: "Navigasi Perencanaan",
    tabs: [
      { href: "/perencanaan", label: "Ringkasan", roles: HR_ROLES },
      {
        href: "/perencanaan/peta-jabatan",
        label: "Peta Jabatan",
        // Daftar formasi dilebur ke sini; `/perencanaan/formasi/{id}` beserta
        // sub-halamannya tetap hidup sebagai detail dan harus menyalakan tab
        // ini — tanpa alias, prefix terpanjang jatuh ke tab Ringkasan.
        matchPrefixes: ["/perencanaan/formasi"],
        roles: HR_ROLES,
      },
      {
        href: "/perencanaan/penempatan",
        label: "Penempatan",
        roles: HR_ROLES,
      },
      {
        href: "/perencanaan/antrean",
        label: "Belum Ditempatkan",
        roles: ["SUPER_ADMIN", "ADMIN", "KEPALA"],
      },
      {
        href: "/perencanaan/jabatan",
        label: "Katalog Jabatan",
        roles: HR_ROLES,
      },
      {
        href: "/perencanaan/rencana",
        label: "Rencana",
        // Halaman detail periode (`/perencanaan/rencana/{periodeId}`) tidak
        // punya tab sendiri — prefix ini menyalakan tab Rencana di sana, dan
        // (lewat `hideBreadcrumbOnMatch`) menyembunyikan breadcrumb juga.
        matchPrefixes: ["/perencanaan/rencana"],
        hideBreadcrumbOnMatch: true,
        roles: ["SUPER_ADMIN", "ADMIN", "KEPALA"],
      },
      {
        href: "/perencanaan/proyeksi",
        label: "Proyeksi",
        roles: ["SUPER_ADMIN", "ADMIN", "KEPALA"],
      },
    ],
  },
];

function hasRole(roles: AppRole[], role: string | undefined): boolean {
  return !!role && roles.some((r) => r === role);
}

/**
 * Label + tab yang lolos filter role untuk satu grup — dipakai layout
 * (server component, tidak tahu pathname) untuk merender `SectionTabs`-nya
 * sendiri. Label ikut dikembalikan dari sini (bukan di-hardcode ulang di
 * layout) supaya tetap satu sumber kebenaran.
 */
export function resolveSectionTabsForGroup(
  groupKey: SectionTabGroupKey,
  role: string | undefined
): { label: string; tabs: SectionTab[] } {
  const group = SECTION_TAB_GROUPS.find((g) => g.key === groupKey);
  if (!group) return { label: "", tabs: [] };
  return { label: group.label, tabs: group.tabs.filter((tab) => hasRole(tab.roles, role)) };
}

/**
 * Suppress breadcrumb HANYA untuk tab yang eksplisit menandai
 * `hideBreadcrumbOnMatch: true` (saat ini cuma Rencana, karena
 * `/perencanaan/rencana` selalu redirect ke halaman detail periode aktif dan
 * tidak punya "halaman list" bermakna). Tab lain — termasuk exact match ke
 * `tab.href` — TIDAK menyembunyikan breadcrumb; breadcrumb standar tampil
 * konsisten di semua halaman, tab bar cukup jadi penanda posisi tambahan.
 */
function tabMatchesForBreadcrumb(
  tab: SectionTab & { hideBreadcrumbOnMatch?: boolean },
  pathname: string
): boolean {
  if (!tab.hideBreadcrumbOnMatch) return false;
  if (tab.href === pathname) return true;
  return (tab.matchPrefixes ?? []).some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

/**
 * true hanya bila `pathname` cocok dengan tab ber-`hideBreadcrumbOnMatch`
 * yang lolos filter role DI SEBUAH grup yang benar-benar merender strip tab
 * (>1 tab tersisa). Diekspos terpisah dari `isSectionTabPath` supaya aturan
 * ">1" bisa diuji langsung dengan grup sintetis, bukan cuma lewat data asli.
 */
export function isPathActiveInGroup(
  group: SectionTabGroup,
  pathname: string,
  role: string | undefined
): boolean {
  const tabs = group.tabs.filter((tab) => hasRole(tab.roles, role));
  return tabs.length > 1 && tabs.some((tab) => tabMatchesForBreadcrumb(tab, pathname));
}

/**
 * Dipakai breadcrumb: true hanya untuk rollup ber-`hideBreadcrumbOnMatch`
 * (Rencana) — satu-satunya kasus breadcrumb sengaja tidak tampil.
 */
export function isSectionTabPath(
  pathname: string,
  role: string | undefined
): boolean {
  return SECTION_TAB_GROUPS.some((group) =>
    isPathActiveInGroup(group, pathname, role)
  );
}
