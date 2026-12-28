/**
 * Modul: NewReminderHttpClient
 * Tanggung jawab: Klien `POST /api/v1/notifications`. Tidak pernah melempar dan tidak pernah
 * meneruskan isi respons: hanya kode galat yang keluar dari modul ini.
 */
import { z } from "zod";
import type {
  HasilKirimNotifikasi,
  IPengirimNotifikasi,
  NotifikasiKeluar,
} from "@/core/repositories/IPengirimNotifikasi";
import { kodeAlasan } from "@/core/services/pesan-wa";

const Diterima = z.object({
  notification: z.object({
    id: z.string().min(1),
    status: z.enum(["QUEUED", "SENT", "FAILED", "EXPIRED"]),
    lastError: z.string().nullish(),
  }),
});

export class NewReminderHttpClient implements IPengirimNotifikasi {
  constructor(
    private readonly cfg: { baseUrl: string; apiKey: string; fetchImpl?: typeof fetch; timeoutMs?: number },
  ) {}

  async kirim(n: NotifikasiKeluar): Promise<HasilKirimNotifikasi> {
    let res: Response;
    try {
      res = await (this.cfg.fetchImpl ?? fetch)(new URL("/api/v1/notifications", this.cfg.baseUrl), {
        method: "POST",
        headers: { Authorization: `Bearer ${this.cfg.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          recipient: { menaraPegawaiId: n.menaraPegawaiId },
          message: n.pesan,
          topic: n.topik,
          priority: "urgent",
          idempotencyKey: n.idempotencyKey,
        }),
        signal: AbortSignal.timeout(this.cfg.timeoutMs ?? 15_000),
        // Jangan ikuti redirect: header Authorization tidak boleh pindah ke host lain.
        redirect: "error",
        cache: "no-store",
      });
    } catch {
      return { jenis: "COBA_LAGI", alasan: "gateway_tidak_terjangkau" };
    }

    const isi: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      const galat = (isi as { error?: unknown } | null)?.error;
      // Halaman galat proxy, bukan jawaban new-reminder.
      if (res.status >= 500 && typeof galat !== "string") return { jenis: "COBA_LAGI", alasan: "gateway_tidak_terjangkau" };
      const alasan = kodeAlasan(galat);
      // Selain 400 bisa pulih: kunci diperbaiki operator, batas laju lewat, server hidup lagi.
      // `unknown_user` juga bisa sementara: new-reminder menyegarkan daftar pegawai paling cepat tiap 30 detik.
      const tetap = res.status === 400 && alasan !== "unknown_user";
      return { jenis: tetap ? "DITOLAK" : "COBA_LAGI", alasan };
    }
    const parsed = Diterima.safeParse(isi);
    if (!parsed.success) return { jenis: "COBA_LAGI", alasan: "respons_tidak_dikenal" };
    const { id, status, lastError } = parsed.data.notification;
    return { jenis: "DITERIMA", notifikasiId: id, status, alasan: lastError ? kodeAlasan(lastError) : null };
  }
}
