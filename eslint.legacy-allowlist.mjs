/**
 * Daftar pengecualian untuk pagar arsitektur menara.
 *
 * CORE_LAYER / APP_LAYER / SIZE: pelanggaran lama yang sudah ada sebelum
 * pagar dinyalakan. HANYA BOLEH MENYUSUT — menambah file tanpa menaikkan
 * MAX membuat lint gagal saat memuat konfigurasi. Tiap PR pembersihan
 * wajib menurunkan MAX yang bersangkutan.
 *
 * API_ORCHESTRATION berbeda: route sync dan pipeline impor adalah orkestrasi
 * khusus yang diakui AGENTS.md menara ("jangan dijadikan preseden") —
 * permanen, tidak wajib menyusut, tetap tidak boleh bertambah.
 * Lihat docs/refactor/ARCHITECTURE.md.
 */

/**
 * Path route App Router mengandung `(group)` dan `[param]`, yang bagi minimatch
 * adalah sintaks glob — tanpa di-escape, entri allowlist tak pernah cocok dan
 * pengecualiannya diam-diam tak berlaku.
 */
export function escapeGlob(path) {
  return path.replace(/[()[\]{}!*?+@]/g, "\\$&");
}

/** File core/ yang masih memakai PrismaClient/tipe model Prisma atau mengimpor infrastructure (Track A: satu agregat per PR). */
export const CORE_LAYER_ALLOWLIST = [];
export const CORE_LAYER_MAX = 0;

/** Halaman/Server Action app/ (non-API) yang melanggar pagar lapisan: sentuh database langsung atau instansiasi use case tanpa composition. Wajib turun ke 0. */
export const APP_LAYER_ALLOWLIST = [
];
export const APP_LAYER_MAX = 0;

/** Route/service API yang diakui AGENTS.md sebagai orkestrasi khusus. Permanen. */
export const API_ORCHESTRATION_ALLOWLIST = [
  "src/app/api/health/route.ts",
  "src/app/api/internal/pegawai/route.ts",
  "src/app/api/sync/v1/pegawai/changes/route.ts",
  "src/app/api/sync/v1/pegawai/snapshot/route.ts",
  "src/app/api/v1/audit/route.ts",
  "src/app/api/v1/dashboard/statistik-sdm/route.ts",
  "src/app/api/v1/import/abk/_service.ts",
  "src/app/api/v1/import/pak/_service.ts",
  "src/app/api/v1/pegawai/sync/apply/route.ts",
  "src/app/api/v1/pegawai/sync/preview/route.ts",
  "src/app/api/v1/pegawai/sync/route.ts",
];
export const API_ORCHESTRATION_MAX = 11;

/** File yang melewati batas 600 baris. */
export const SIZE_ALLOWLIST = [
  "src/app/(dashboard)/kenaikan-pangkat/pegawai/[id]/page.tsx",
  "src/core/use-cases/pegawai/SyncPegawaiFromExcel.ts",
];
export const SIZE_MAX = 2;
