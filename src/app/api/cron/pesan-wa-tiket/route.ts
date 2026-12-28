/**
 * Modul: API: /api/cron/pesan-wa-tiket
 * Tanggung jawab: Mengirim ulang WhatsApp tiket yang tertunda, dipanggil scheduler deploy.
 * Di luar matcher `proxy.ts`; satu-satunya kredensial adalah `Authorization: Bearer $CRON_SECRET`.
 */

import { AuthenticationError } from "@/core/errors/domain-error";
import { resolveKirimPesanWaUseCase } from "@/application/composition/pesan-wa";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { cronBerizin } from "@/shared/lib/cron-secret";

export async function POST(req: Request) {
  return withErrorMapping(async () => {
    if (!cronBerizin(req)) throw new AuthenticationError();
    const hasil = await resolveKirimPesanWaUseCase().execute();
    return ok(hasil ? { status: "SELESAI", ...hasil } : { status: "DILEWATI", alasan: "BELUM_DIKONFIGURASI" });
  });
}
