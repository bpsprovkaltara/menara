import {
  KategoriTiket,
  StatusTiket,
  JenisPengajuanKepegawaian,
} from "@/generated/prisma/enums";

export const KATEGORI_TIKET_LABELS: Record<KategoriTiket, string> = {
  TANYA_JAWAB: "Tanya Jawab",
  PENGAJUAN_NOMOR_SURAT: "Pengajuan Kepegawaian",
  SAPA_SDM: "SAPA SDM: Konsultasi dan Konseling Pegawai",
};

// Sub-pilihan yang hanya muncul saat kategori "Pengajuan Kepegawaian" dipilih.
export const JENIS_PENGAJUAN_LABELS: Record<JenisPengajuanKepegawaian, string> = {
  NOMOR_SURAT_SK: "Pengajuan/Permohonan Nomor Surat/SK",
  PRESENSI: "Presensi",
  CUTI_IZIN: "Cuti/Izin",
  PERUBAHAN_DATA: "Perubahan Data Kepegawaian",
};

export const STATUS_TIKET_LABELS: Record<StatusTiket, string> = {
  MENUNGGU: "Menunggu",
  DIPROSES: "Diproses",
  SELESAI: "Selesai",
};

// Variant badge disesuaikan dengan konvensi StatusBadge design-system yang
// sudah dipakai di halaman lain (mis. Pegawai) — sesuaikan bila nama variant
// berbeda di package @bpsprovkaltara/design-system versi terbaru.
export const STATUS_TIKET_VARIANT: Record<
  StatusTiket,
  "pending" | "revised" | "approved"
> = {
  MENUNGGU: "pending",
  DIPROSES: "revised",
  SELESAI: "approved",
};