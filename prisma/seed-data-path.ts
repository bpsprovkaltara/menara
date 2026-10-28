import { existsSync } from "node:fs";
import { join } from "node:path";

/**
 * Path fixture di `prisma/seed-data/`. Data pegawai asli hanya ada di
 * `prisma/seed-data/private/` (di-gitignore); bila berkas di sana ada, itu
 * yang dipakai. Tanpa folder private (CI, clone baru) jatuh ke versi sintetis
 * yang ter-commit. Lihat `docs/development.md` → Data pegawai.
 */
export function seedDataPath(name: string): { path: string; isPrivate: boolean } {
  const privatePath = join(__dirname, "seed-data", "private", name);
  if (existsSync(privatePath)) return { path: privatePath, isPrivate: true };
  return { path: join(__dirname, "seed-data", name), isPrivate: false };
}
