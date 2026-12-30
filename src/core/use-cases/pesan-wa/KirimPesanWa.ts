import type { HasilKirimNotifikasi, IPengirimNotifikasi } from "@/core/repositories/IPengirimNotifikasi";
import type { IPesanWaStore } from "@/core/repositories/IPesanWaStore";
import {
  DARI_GATEWAY,
  PERCOBAAN_MAKS,
  susunPesanTiket,
  UMUR_MAKS_MS,
  type StatusPesanWa,
} from "@/core/services/pesan-wa";

/** Batas per putaran supaya satu panggilan cron tetap singkat. */
const MAKS_PER_PUTARAN = 50;

/** Mengirim pesan yang jatuh tempo. Dipanggil setelah tulisan petugas dan oleh cron. */
export class KirimPesanWa {
  constructor(
    /** `null` bila new-reminder belum dikonfigurasi. */
    private readonly pengirim: IPengirimNotifikasi | null,
    private readonly store: IPesanWaStore,
    private readonly jam: () => Date = () => new Date(),
  ) {}

  async execute(): Promise<{ diproses: number; diterima: number } | null> {
    if (!this.pengirim) return null;
    const hitung = { diproses: 0, diterima: 0 };
    while (hitung.diproses < MAKS_PER_PUTARAN) {
      const sekarang = this.jam();
      const pesan = await this.store.ambilBerikutnya(sekarang);
      if (!pesan) break;
      hitung.diproses += 1;
      if (pesan.usang) {
        await this.store.simpanHasilKirim(pesan.id, { status: "DIGANTI", alasan: null });
        continue;
      }
      if (sekarang.getTime() - pesan.createdAt.getTime() > UMUR_MAKS_MS) {
        await this.store.simpanHasilKirim(pesan.id, { status: "KEDALUWARSA", alasan: "sla_expired" });
        continue;
      }
      const hasil = await this.pengirim.kirim({
        menaraPegawaiId: pesan.pemilikPegawaiId,
        pesan: susunPesanTiket(pesan.tiketId, pesan.statusTiket),
        topik: "Layanan Kepegawaian",
        // ID baris tetap untuk satu peristiwa: percobaan ulang tidak mengirim dua kali.
        idempotencyKey: `menara:tiket:${pesan.tiketId}:${pesan.id}`,
      });
      if (hasil.jenis === "DITERIMA") hitung.diterima += 1;
      await this.store.simpanHasilKirim(pesan.id, {
        status: statusBaru(hasil, pesan.percobaan),
        alasan: hasil.alasan,
        ...(hasil.jenis === "DITERIMA" ? { notifikasiId: hasil.notifikasiId } : {}),
      });
      // Gangguan new-reminder mengenai semua pesan: jangan habiskan percobaan sisanya.
      if (hasil.jenis === "COBA_LAGI" && hasil.alasan !== "unknown_user") break;
    }
    return hitung;
  }
}

function statusBaru(hasil: HasilKirimNotifikasi, percobaan: number): StatusPesanWa {
  if (hasil.jenis === "DITERIMA") return DARI_GATEWAY[hasil.status];
  return hasil.jenis === "DITOLAK" || percobaan >= PERCOBAAN_MAKS ? "GAGAL" : "MENUNGGU";
}
