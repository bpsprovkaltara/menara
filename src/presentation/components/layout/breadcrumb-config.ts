import type { NavItem } from "./nav-config";

/** Label untuk segmen URL yang bukan item navigasi utama. */
const SEGMENT_LABELS: Record<string, string> = {
  pegawai: "Pegawai",
  "unit-kerja": "Unit Kerja",
  "tim-kerja": "Tim Kerja",
  "petugas-layanan": "Petugas Layanan",
  "sinkronisasi-tim": "Sinkronisasi Tim",
  "jabatan-penugasan": "Jabatan Penugasan",
  usulan: "Usulan",
  periode: "Periode",
  formasi: "Formasi",
  "peta-jabatan": "Peta Jabatan",
  jabatan: "Katalog Jabatan",
  penempatan: "Penempatan",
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
  "/perencanaan/formasi": {
    href: "/perencanaan/peta-jabatan",
    label: "Peta Jabatan",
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
  // Indeks navItems by href untuk lookup O(1)
  const navMap = new Map(navItems.map((n) => [n.href, n.label]));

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
