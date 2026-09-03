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

/** File core/ yang masih mengimpor tipe Prisma (client/models/internal) atau infrastructure. */
export const CORE_LAYER_ALLOWLIST = [
  "src/core/entities/AkBulanan.ts",
  "src/core/entities/DokumenKepegawaian.ts",
  "src/core/entities/FormasiJabatan.ts",
  "src/core/entities/KeanggotaanTim.ts",
  "src/core/entities/Pegawai.ts",
  "src/core/entities/PenugasanJabatan.ts",
  "src/core/entities/RekomendasiKepala.ts",
  "src/core/entities/RencanaPenugasan.ts",
  "src/core/entities/SkenarioProyeksi.ts",
  "src/core/entities/TimKerja.ts",
  "src/core/entities/UnitKerja.ts",
  "src/core/entities/UsulanKenaikanPangkat.ts",
  "src/core/repositories/IAkBulananRepository.ts",
  "src/core/repositories/IDokumenKepegawaianRepository.ts",
  "src/core/repositories/IFormasiJabatanRepository.ts",
  "src/core/repositories/IPegawaiRepository.ts",
  "src/core/repositories/IPenugasanJabatanRepository.ts",
  "src/core/repositories/IRekomendasiKepalaRepository.ts",
  "src/core/repositories/IRencanaPenugasanRepository.ts",
  "src/core/repositories/ISkenarioProyeksiRepository.ts",
  "src/core/repositories/ITimKerjaRepository.ts",
  "src/core/repositories/IUsulanKenaikanPangkatRepository.ts",
  "src/core/services/audit-log.ts",
  "src/core/services/pegawai-change-log.ts",
  "src/core/use-cases/abk/RekapSelisih.ts",
  "src/core/use-cases/abk/RekomendasiPenugasan.ts",
  "src/core/use-cases/abk/SaranPromosi.ts",
  "src/core/use-cases/ak-bulanan/DeleteAkBulanan.ts",
  "src/core/use-cases/ak-bulanan/UpsertAkBulanan.ts",
  "src/core/use-cases/dashboard/AgendaKepegawaian.ts",
  "src/core/use-cases/dashboard/AktivitasTerakhir.ts",
  "src/core/use-cases/dashboard/NotifikasiRingkasan.ts",
  "src/core/use-cases/dashboard/RingkasanStatistikSDM.ts",
  "src/core/use-cases/dokumen-kepegawaian/CreateDokumenKepegawaian.ts",
  "src/core/use-cases/jabatan/KatalogJabatan.ts",
  "src/core/use-cases/kelayakan/RankingKelayakan.ts",
  "src/core/use-cases/mutasi/HitungSkorMutasi.ts",
  "src/core/use-cases/mutasi/RescoreSemuaUntukPeriode.ts",
  "src/core/use-cases/pak/DaftarKenaikanPangkat.ts",
  "src/core/use-cases/pak/HitungProyeksiPAK.ts",
  "src/core/use-cases/pak/ProfilKenaikanPangkat.ts",
  "src/core/use-cases/pak/RingkasanKenaikanPangkat.ts",
  "src/core/use-cases/pegawai/CreatePegawai.ts",
  "src/core/use-cases/pegawai/KesehatanDataPegawai.ts",
  "src/core/use-cases/pegawai/SyncPegawaiFromExcel.ts",
  "src/core/use-cases/penugasan-jabatan/AntreanBelumDitempatkan.ts",
  "src/core/use-cases/penugasan-jabatan/CreatePenugasanJabatan.ts",
  "src/core/use-cases/penugasan-jabatan/PapanPenempatan.ts",
  "src/core/use-cases/rekomendasi/DeleteRekomendasiKepala.ts",
  "src/core/use-cases/rekomendasi/UpsertRekomendasiKepala.ts",
  "src/core/use-cases/rencana-penugasan/CreateRencanaPenugasan.ts",
  "src/core/use-cases/rencana-penugasan/RealisasiRencanaPenugasan.ts",
  "src/core/use-cases/rencana-penugasan/validate-bentuk-kolom.ts",
  "src/core/use-cases/skenario-proyeksi/HitungSkenarioProyeksi.ts",
  "src/core/use-cases/skenario-proyeksi/SaveSkenarioProyeksi.ts",
  "src/core/use-cases/tim-kerja/CreateTimKerja.ts",
  "src/core/use-cases/tim-kerja/GetTimKerja.ts",
  "src/core/use-cases/tim-kerja/KeluarkanPegawaiDariTim.ts",
  "src/core/use-cases/tim-kerja/ListTimKerja.ts",
  "src/core/use-cases/tim-kerja/TambahkanAnggotaTim.ts",
  "src/core/use-cases/tim-kerja/UbahJabatanPenugasanAnggota.ts",
  "src/core/use-cases/tim-kerja/UpdateTimKerja.ts",
  "src/core/use-cases/tugas-belajar/HitungSkorTugasBelajar.ts",
  "src/core/use-cases/tugas-belajar/RescoreSemuaUntukPeriode.ts",
  "src/core/use-cases/unit-kerja/TetapkanKepalaSatker.ts",
  "src/core/use-cases/usulan-kp/BuatUsulan.ts",
  "src/core/use-cases/usulan-kp/UbahStatusUsulan.ts",
  "src/core/use-cases/usulan-kp/UpdateUsulan.ts",
  "src/core/use-cases/usulan-kp/hitung-ak-usulan.ts",
];
export const CORE_LAYER_MAX = 69;

/** Halaman/Server Action app/ (non-API) yang melanggar pagar lapisan: sentuh database langsung atau instansiasi use case tanpa composition. Wajib turun ke 0. */
export const APP_LAYER_ALLOWLIST = [
  "src/app/(dashboard)/(kepegawaian)/pegawai/[id]/account-actions.ts",
  "src/app/(dashboard)/(kepegawaian)/pegawai/[id]/edit/page.tsx",
  "src/app/(dashboard)/(kepegawaian)/pegawai/[id]/page.tsx",
  "src/app/(dashboard)/(kepegawaian)/pegawai/kesehatan-data/page.tsx",
  "src/app/(dashboard)/(kepegawaian)/pegawai/page.tsx",
  "src/app/(dashboard)/(kepegawaian)/tim-kerja/[id]/page.tsx",
  "src/app/(dashboard)/(kepegawaian)/tim-kerja/fungsi/page.tsx",
  "src/app/(dashboard)/(kepegawaian)/tim-kerja/jabatan-penugasan/page.tsx",
  "src/app/(dashboard)/(kepegawaian)/tim-kerja/page.tsx",
  "src/app/(dashboard)/(kepegawaian)/unit-kerja/[id]/page.tsx",
  "src/app/(dashboard)/dashboard/page.tsx",
  "src/app/(dashboard)/kenaikan-pangkat/page.tsx",
  "src/app/(dashboard)/kenaikan-pangkat/pegawai/[id]/simulasi/page.tsx",
  "src/app/(dashboard)/kenaikan-pangkat/pegawai/page.tsx",
  "src/app/(dashboard)/kenaikan-pangkat/periode/page.tsx",
  "src/app/(dashboard)/kenaikan-pangkat/usulan/page.tsx",
  "src/app/(dashboard)/kepala/kandidat/page.tsx",
  "src/app/(dashboard)/kepala/pegawai/page.tsx",
  "src/app/(dashboard)/kepala/persetujuan/page.tsx",
  "src/app/(dashboard)/mutasi/page.tsx",
  "src/app/(dashboard)/mutasi/pegawai/[id]/page.tsx",
  "src/app/(dashboard)/mutasi/pegawai/page.tsx",
  "src/app/(dashboard)/perencanaan/formasi/[id]/kebutuhan/page.tsx",
  "src/app/(dashboard)/perencanaan/formasi/[id]/page.tsx",
  "src/app/(dashboard)/perencanaan/formasi/[id]/penugasan/page.tsx",
  "src/app/(dashboard)/perencanaan/proyeksi/page.tsx",
  "src/app/(dashboard)/perencanaan/rencana/[periodeId]/page.tsx",
  "src/app/(dashboard)/saya/page.tsx",
  "src/app/(dashboard)/sistem/api-client/page.tsx",
  "src/app/(dashboard)/sistem/audit/page.tsx",
  "src/app/(dashboard)/sistem/pengguna/page.tsx",
  "src/app/actions/auth.ts",
];
export const APP_LAYER_MAX = 32;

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
