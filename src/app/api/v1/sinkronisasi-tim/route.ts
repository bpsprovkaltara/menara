/**
 * Modul: API: /api/v1/sinkronisasi-tim
 * Tanggung jawab: Status dan pemicu manual sinkronisasi tim dari Kinara.
 * Hanya ADMIN/SUPER_ADMIN (`requireWrite`). Ini bukan jalan tulis ke salinan baca:
 * penulisnya tetap layanan sinkronisasi. Kegagalan sinkronisasi dibalas 200 dengan
 * `status: "GAGAL"` (hasil operasi, bukan galat permintaan); tanpa konfigurasi 409.
 */

import { requireWrite } from "@/shared/lib/authz";
import {
  resolveBacaStatusSinkronTimUseCase,
  resolveSinkronkanTimUseCase,
} from "@/application/composition/kinara-tim-sync";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";

export async function GET() {
  return withErrorMapping(async () => {
    await requireWrite();
    return ok(unwrap(await resolveBacaStatusSinkronTimUseCase().execute()));
  });
}

/** `?mode=snapshot` = pemulihan (muat ulang penuh); tanpa itu: snapshot awal atau changes. */
export async function POST(req: Request) {
  return withErrorMapping(async () => {
    const session = await requireWrite();
    const mode = new URL(req.url).searchParams.get("mode") === "snapshot" ? "SNAPSHOT" : "OTOMATIS";
    return ok(unwrap(await resolveSinkronkanTimUseCase().execute({ actorId: session.user.id, mode })));
  });
}
