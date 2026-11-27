/**
 * Modul: API: /api/cron/sinkronisasi-tim
 * Tanggung jawab: Pemicu terjadwal sinkronisasi snapshot tim Kinara, dipanggil scheduler deploy.
 * Di luar matcher `proxy.ts` (bukan /api/v1 atau /api/internal) dan tidak membaca sesi:
 * satu-satunya kredensial adalah `Authorization: Bearer $CRON_SECRET`. Menjalankan use case yang
 * sama dengan tombol manual; tabrakan ditangani lease di dalam use case.
 */

import { createHash, timingSafeEqual } from "node:crypto";
import { AuthenticationError } from "@/core/errors/domain-error";
import {
  resolveBacaStatusSinkronTimUseCase,
  resolveSinkronkanSnapshotTimUseCase,
} from "@/application/composition/kinara-tim-sync";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";

const sha = (s: string) => createHash("sha256").update(s).digest();

function rahasiaCocok(header: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || !header?.startsWith("Bearer ")) return false;
  // Hash dulu agar panjang sama; perbandingan waktu-konstan.
  return timingSafeEqual(sha(header.slice(7)), sha(secret));
}

export async function POST(req: Request) {
  return withErrorMapping(async () => {
    if (!rahasiaCocok(req.headers.get("authorization"))) throw new AuthenticationError();
    const status = unwrap(await resolveBacaStatusSinkronTimUseCase().execute());
    if (!status.dikonfigurasi) return ok({ status: "DILEWATI", alasan: "BELUM_DIKONFIGURASI" });
    const hasil = await resolveSinkronkanSnapshotTimUseCase().execute({ actorId: null });
    // Satu-satunya Conflict saat sudah terkonfigurasi adalah lease yang sedang dipegang.
    if (!hasil.ok && hasil.error.code === "CONFLICT") return ok({ status: "DILEWATI", alasan: "SEDANG_BERJALAN" });
    return ok(unwrap(hasil));
  });
}
