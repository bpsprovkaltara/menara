// Membundel seed referensi dan backfill akun menjadi .mjs mandiri untuk container.
// Impor pegawai dan ABK berjalan lewat UI; runner tidak membawa pintu CLI lama.
import { build } from "esbuild";

// Skrip memakai __dirname (CJS) sedangkan client Prisma memakai
// import.meta.url (ESM). Format ESM + shim ini memenuhi keduanya.
const banner = [
  'import { createRequire as __createRequire } from "node:module";',
  'import { fileURLToPath as __fileURLToPath } from "node:url";',
  'import { dirname as __pathDirname } from "node:path";',
  "const require = __createRequire(import.meta.url);",
  "const __filename = __fileURLToPath(import.meta.url);",
  "const __dirname = __pathDirname(__filename);",
].join("\n");

await build({
  entryPoints: ["prisma/seed.ts", "scripts/backfill-akun-pegawai.ts"],
  outdir: "prisma",
  entryNames: "[name]",
  outExtension: { ".js": ".mjs" },
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  // Dependensi opsional pg, tidak dipakai.
  external: ["pg-native"],
  banner: { js: banner },
  logLevel: "warning",
});
