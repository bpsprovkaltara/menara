import type { NavItem } from "./nav-config";

/** Satu baris hasil di command palette. */
export type SearchTarget = {
  /** Kunci React sekaligus `value` cmdk — harus unik lintas grup. */
  id: string;
  href: string;
  label: string;
  /** Baris keterangan di bawah label. Tidak pernah berisi PII seperti NIP. */
  hint?: string;
};

export type EntityKind = "pegawai" | "unit-kerja" | "formasi";

/** Sumber entitas: endpoint HR/dashboard yang sudah ada. */
export const ENTITY_SOURCES: { kind: EntityKind; group: string; endpoint: string }[] = [
  { kind: "pegawai", group: "Pegawai", endpoint: "/api/v1/pegawai" },
  { kind: "unit-kerja", group: "Unit Kerja", endpoint: "/api/v1/unit-kerja" },
  { kind: "formasi", group: "Formasi Jabatan", endpoint: "/api/v1/formasi-jabatan" },
];

export const ENTITY_LIMIT = 5;

/** Query lebih pendek dari ini tidak dikirim ke server. */
export const MIN_QUERY_LENGTH = 2;

/**
 * Endpoint entitas dijaga guard server masing-masing. Gerbang klien
 * ini hanya mencegah request yang pasti 403 — bukan pengganti guard server.
 */
const HR_ROLES = new Set(["SUPER_ADMIN", "ADMIN"]);

export function shouldSearchEntities(role: string): boolean {
  return HR_ROLES.has(role);
}

/**
 * Cocokkan query ke label navigasi (termasuk sub-halaman di `children`).
 * `navItems` sudah difilter per role di Server Component layout, jadi tidak
 * ada target yang bocor lintas role.
 */
export function filterNavTargets(navItems: NavItem[], query: string): SearchTarget[] {
  const flat: SearchTarget[] = [];
  for (const item of navItems) {
    if (item.children && item.children.length > 0) {
      for (const child of item.children) {
        flat.push({ id: child.href, href: child.href, label: child.label, hint: item.label });
      }
    } else {
      flat.push({ id: item.href, href: item.href, label: item.label });
    }
  }

  const q = query.trim().toLowerCase();
  if (!q) return flat;

  return flat.filter(
    (target) =>
      target.label.toLowerCase().includes(q) ||
      (target.hint?.toLowerCase().includes(q) ?? false),
  );
}

export function buildEntityRequestUrl(endpoint: string, query: string): string {
  return `${endpoint}?search=${encodeURIComponent(query)}&limit=${ENTITY_LIMIT}`;
}

function str(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

/**
 * Petakan baris API menjadi target palette. Baris yang bentuknya tidak sesuai
 * dilewati diam-diam — palette bukan tempat memunculkan error parsing.
 */
export function toSearchTargets(kind: EntityKind, rows: unknown[]): SearchTarget[] {
  const targets: SearchTarget[] = [];

  for (const row of rows) {
    if (typeof row !== "object" || row === null) continue;
    const record = row as Record<string, unknown>;
    const id = str(record.id);
    if (!id) continue;

    if (kind === "pegawai") {
      const label = str(record.namaLengkap);
      if (!label) continue;
      // Hanya nama + jabatan; NIP adalah PII dan tidak ditampilkan di palette.
      targets.push({ id: `pegawai:${id}`, href: `/pegawai/${id}`, label, hint: str(record.jabatan) });
      continue;
    }

    if (kind === "unit-kerja") {
      const label = str(record.name);
      if (!label) continue;
      // Halaman unit kerja menampilkan seluruh pohon tanpa filter, jadi anchor
      // baris lebih berguna daripada param `search` yang tidak dibaca halaman.
      targets.push({
        id: `unit-kerja:${id}`,
        href: `/unit-kerja#unit-${id}`,
        label,
        hint: str(record.code),
      });
      continue;
    }

    const label = str(record.namaJabatan);
    if (!label) continue;
    // Daftar formasi sudah dilebur ke Peta Jabatan — arahkan deep-link
    // pencarian ke halaman detail formasi (id tersedia di hasil pencarian).
    targets.push({
      id: `formasi:${id}`,
      href: `/perencanaan/formasi/${id}`,
      label,
    });
  }

  return targets;
}
