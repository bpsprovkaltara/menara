/**
 * Akun uji seragam (TESTING.md workspace §4): satu sumber untuk seed dev,
 * test, dan E2E. Sandi bukan rahasia; seed menolak menanamnya di produksi,
 * di host non-lokal, atau di database selain `menara`, `*_dev`, `*_test`.
 */

export const TEST_PASSWORD = "Test1234!";

export type PeranAkunUji = "SUPER_ADMIN" | "ADMIN" | "KEPALA" | "PEGAWAI";

/** Pegawai demo seed yang ditautkan ke akun; `null` = akun tanpa pegawai. */
export type PegawaiAkunUji = "kepalaProvinsi" | "statistisiMuda" | "pranataKomputer" | null;

export interface AkunUji {
  id: string;
  email: string;
  nama: string;
  peran: PeranAkunUji;
  pegawai: PegawaiAkunUji;
  aktif: boolean;
}

export const AKUN_UJI: readonly AkunUji[] = [
  { id: "30000000-0000-0000-0000-000000000001", email: "superadmin@test.local", nama: "Uji Super Admin", peran: "SUPER_ADMIN", pegawai: null, aktif: true },
  { id: "30000000-0000-0000-0000-000000000002", email: "admin@test.local", nama: "Uji Admin", peran: "ADMIN", pegawai: null, aktif: true },
  // Kepala unit provinsi lewat formasi resmi di data demo: scope KEPALA tidak kosong.
  { id: "30000000-0000-0000-0000-000000000003", email: "kepala@test.local", nama: "Uji Kepala", peran: "KEPALA", pegawai: "kepalaProvinsi", aktif: true },
  { id: "30000000-0000-0000-0000-000000000004", email: "pegawai@test.local", nama: "Uji Pegawai", peran: "PEGAWAI", pegawai: "statistisiMuda", aktif: true },
  // Peran sama dengan `pegawai`, unit lain (Malinau): bahan uji isolasi data.
  { id: "30000000-0000-0000-0000-000000000005", email: "pegawai2@test.local", nama: "Uji Pegawai 2", peran: "PEGAWAI", pegawai: "pranataKomputer", aktif: true },
  { id: "30000000-0000-0000-0000-000000000006", email: "nonaktif@test.local", nama: "Uji Nonaktif", peran: "PEGAWAI", pegawai: null, aktif: false },
  { id: "30000000-0000-0000-0000-000000000007", email: "tanpaunit@test.local", nama: "Uji Tanpa Unit", peran: "PEGAWAI", pegawai: null, aktif: true },
];

/** Alasan penolakan seed akun uji, atau `null` bila boleh. */
export function alasanTolakSeedUji(env: Record<string, string | undefined>): string | null {
  if (env.NODE_ENV === "production") return "NODE_ENV=production";
  const nilai = env.DATABASE_URL;
  if (!nilai) return "DATABASE_URL kosong";
  let url: URL;
  try {
    url = new URL(nilai);
  } catch {
    return "DATABASE_URL tidak valid";
  }
  // Compose/Coolify memakai DB bernama `menara` juga; host lokal yang membedakan dev.
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.searchParams.has("host")) {
    return `host database "${url.hostname}" bukan localhost`;
  }
  const nama = decodeURIComponent(url.pathname.replace(/^\//, ""));
  if (nama === "menara" || /^[a-z0-9_]+_(dev|test)$/.test(nama)) return null;
  return `nama database "${nama}" bukan menara, *_dev, atau *_test`;
}
