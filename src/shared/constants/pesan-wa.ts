/** Presenter kegagalan WhatsApp tiket layanan. */

const ALASAN: Record<string, string> = {
  recipient_missing_phone: "Pegawai belum punya nomor WhatsApp yang sah",
  unknown_user: "Pegawai belum dikenal new-reminder",
  invalid_phone: "Nomor WhatsApp pegawai tidak sah",
  reachout_restricted: "WhatsApp menolak pesan karena pegawai belum pernah menghubungi bot",
  sla_expired: "Pesan melewati batas waktu kirim",
  invalid_api_key: "Kunci API new-reminder ditolak",
  forbidden: "Kunci API new-reminder tidak punya izin kirim",
  gateway_tidak_terjangkau: "new-reminder tidak terjangkau",
  galat_lain: "WhatsApp gagal mengirim pesan",
};

export function alasanPesanWa(alasan: string | null, status: string): string {
  if (status === "DITERIMA") return "Belum ada kabar hasil dari new-reminder";
  if (alasan) return ALASAN[alasan] ?? `Galat lain (${alasan})`;
  return status === "KEDALUWARSA" ? ALASAN.sla_expired : "Alasan tidak diketahui";
}
