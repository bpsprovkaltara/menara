// Membundel skrip seed dan impor pegawai menjadi .mjs mandiri supaya bisa
// dijalankan di container runner (tanpa tsx, tanpa src/) lewat terminal
// Coolify: `node prisma/seed.mjs`, `node prisma/import-pegawai.mjs`.
// Output ditulis di samping sumbernya agar __dirname tetap menunjuk ke
// prisma/ dan fixture prisma/seed-data/ ikut terbaca.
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
  entryPoints: ["prisma/seed.ts", "prisma/import-pegawai.ts"],
  outdir: "prisma",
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
