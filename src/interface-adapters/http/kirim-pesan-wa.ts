import { resolveKirimPesanWaUseCase } from "@/application/composition/pesan-wa";

/** Kirim segera tanpa menahan respons; yang gagal diambil lagi oleh cron. */
export function kirimPesanWaDiLatar(): void {
  void resolveKirimPesanWaUseCase()
    .execute()
    .catch((e: unknown) => console.error("[pesan-wa] putaran kirim gagal:", e instanceof Error ? e.name : "galat"));
}
