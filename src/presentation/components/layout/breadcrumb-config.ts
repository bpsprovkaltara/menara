import type { NavItem } from "./nav-config";

/** Label untuk segmen URL yang bukan item navigasi utama. */
const SEGMENT_LABELS: Record<string, string> = {
  pegawai: "Pegawai",
  "unit-kerja": "Unit Kerja",
  "sinkronisasi-tim": "Sinkronisasi Tim",
  "pesan-wa": "WhatsApp Gagal",
  usulan: "Usulan",
  periode: "Periode",
  formasi: "Formasi",
  "peta-jabatan": "Peta Jabatan",
  jabatan: "Katalog Jabatan",
  "pemetaan-nama": "Pemetaan Nama ABK",
  penempatan: "Ubah Penempatan",
  antrean: "Belum Ditempatkan",
  edit: "Edit",
  kebutuhan: "Kebutuhan",
  penugasan: "Penugasan",
  simulasi: "Simulasi",
  abk: "ABK",
  dashboard: "Dashboard",
  saya: "Data Saya",
  baru: "Ajukan",
};

/**
 * Rute yang sudah dilebur: crumb-nya menunjuk langsung ke penggantinya, bukan
 * mengandalkan redirect. `/perencanaan/formasi` tinggal redirect ke Peta
 * Jabatan, jadi crumb induk halaman detail formasi memakai label dan href
 * halaman penggantinya. Dipakai juga untuk segmen yang labelnya bentrok
 * antarmodul (`antrean`).
 */
const PATH_ALIASES: Record<string, { href: string; label: string }> = {
  "/layanan/antrean": { href: "/layanan/antrean", label: "Antrean" },
  "/layanan/petugas": { href: "/layanan/petugas", label: "Petugas Layanan" },
  "/perencanaan/formasi": {
    href: "/perencanaan/peta-jabatan",
    label: "Formasi & Penempatan",
  },
};

/** Pola ID: cuid (c…), uuid, atau numerik murni. */
const ID_RE = /^[0-9]+$|^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$|^c[0-9a-z]{20,}$/i;

export type Crumb = { href: string; label: string; isLast: boolean };

/**
 * Bangun daftar breadcrumb dari pathname saat ini.
 *
 * @param pathname  — hasil usePathname(), mis. "/kenaikan-pangkat/pegawai/abc"
 * @param navItems  — item navigasi dari shell (top-level label canonical)
 * @param overrides — map pathname→label dari BreadcrumbLabelContext (override dinamis)
 */
export function buildCrumbs(
  pathname: string,
  navItems: NavItem[],
  overrides: Record<string, string>,
): Crumb[] {
  // Indeks navItems (anak lebih dulu, lalu induk agar label modul induk menang
  // atas anak pertama yang berbagi href sama seperti Ringkasan / Tiket Saya).
  const navMap = new Map<string, string>();
  for (const item of navItems) {
    for (const child of item.children ?? []) {
      if (child.href !== item.href) {
        navMap.set(child.href, child.label);
      }
    }
  }
  for (const item of navItems) {
    navMap.set(item.href, item.label);
  }

  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) return [];

  const crumbs: Crumb[] = [];
  let accumulated = "";

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    accumulated = `${accumulated}/${seg}`;

    // Label resolusi: nav > static map > override dinamis > "Detail" untuk ID-like
    const fromNav = navMap.get(accumulated);
    const fromStatic = SEGMENT_LABELS[seg];
    const fromOverride = overrides[pathname]; // override hanya untuk leaf (pathname penuh)
    const isIdLike = ID_RE.test(seg);

    let label: string;
    if (fromNav) {
      label = fromNav;
    } else if (fromStatic) {
      label = fromStatic;
    } else if (isIdLike) {
      // Segmen ID: gunakan override dinamis (nama pegawai, dll.) bila ada, else "Detail"
      label = fromOverride ?? "Detail";
    } else {
      // Segmen tak dikenal: title-case tiap kata (mis. "surat-tugas" → "Surat Tugas")
      label = seg
        .split("-")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
    }

    const alias = PATH_ALIASES[accumulated];
    crumbs.push({
      href: alias?.href ?? accumulated,
      label: alias?.label ?? label,
      isLast: i === segments.length - 1,
    });
  }

  return crumbs;
}
