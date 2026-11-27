/**
 * Modul: API: /api/v1/sinkronisasi-tim
 * Tanggung jawab: Status dan pemicu manual sinkronisasi snapshot tim dari Kinara.
 * Hanya ADMIN/SUPER_ADMIN (`requireWrite`). Ini bukan jalan tulis ke salinan baca:
 * penulisnya tetap layanan sinkronisasi. Kegagalan sinkronisasi dibalas 200 dengan
 * `status: "GAGAL"` (hasil operasi, bukan galat permintaan); tanpa konfigurasi 409.
 */

import { requireWrite } from "@/shared/lib/authz";
import {
  resolveBacaStatusSinkronTimUseCase,
  resolveSinkronkanSnapshotTimUseCase,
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

export async function POST() {
  return withErrorMapping(async () => {
    const session = await requireWrite();
    return ok(unwrap(await resolveSinkronkanSnapshotTimUseCase().execute({ actorId: session.user.id })));
  });
}
