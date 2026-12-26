import {
  SectionTabs,
  type SectionTab,
} from "@/presentation/components/patterns/section-tabs";
import { renderNavLink } from "@/presentation/lib/ds-link";

/**
 * Tab halaman saudara di modul Perencanaan. Sidebar hanya memuat tiga menu
 * sesuai urutan kerja (Kondisi Formasi → Formasi & Penempatan → Rencana &
 * Proyeksi) plus Sistem › Referensi ABK; halaman lain dicapai lewat tab ini,
 * bukan lewat item sidebar sendiri.
 */

/** Formasi & Penempatan: kursi satu satker dan daftar lintas satker. HR saja. */
export const TAB_FORMASI_PENEMPATAN: SectionTab[] = [
  {
    href: "/perencanaan/peta-jabatan",
    label: "Kursi per satker",
    // Papan penempatan adalah mode ubah dari kursi satker yang sama.
    matchPrefixes: ["/perencanaan/penempatan"],
  },
  { href: "/perencanaan/antrean", label: "Belum ditempatkan · semua satker" },
];

/** Rencana & Proyeksi: proyeksi adalah hasil rencana, dibaca sesudahnya. */
export const TAB_RENCANA_PROYEKSI: SectionTab[] = [
  { href: "/perencanaan/rencana", label: "Rencana" },
  { href: "/perencanaan/proyeksi", label: "Proyeksi per tahun" },
];

/** Sistem › Referensi ABK: halaman persiapan data, bukan kerja harian. */
export const TAB_REFERENSI_ABK: SectionTab[] = [
  { href: "/perencanaan/jabatan", label: "Katalog jabatan" },
  { href: "/perencanaan/pemetaan-nama", label: "Pemetaan nama ABK" },
];

export function PerencanaanTabs({
  tabs,
  pathname,
  label,
}: {
  tabs: SectionTab[];
  /** Rute halaman yang sedang dirender (server component tidak punya `usePathname`). */
  pathname: string;
  label: string;
}) {
  // Dibungkus blok supaya tidak bersambung dengan switcher lain di baris yang
  // sama (mis. tab periode di Rencana).
  return (
    <div>
      <SectionTabs
        label={label}
        pathname={pathname}
        tabs={tabs}
        renderLink={renderNavLink}
      />
    </div>
  );
}
