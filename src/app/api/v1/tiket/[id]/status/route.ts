/**
 * Modul: API: /api/v1/tiket/[id]/status
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 *
 * POST — ubah status tiket (MENUNGGU/DIPROSES/SELESAI). Hanya ADMIN dan
 *        SUPER_ADMIN. Akses ke tiket SAPA_SDM tetap ditegakkan lewat
 *        GetTiket sebelum status diubah.
 */

import { NextRequest } from "next/server";
import { AppRole } from "@/generated/prisma/enums";
import { requireRole } from "@/shared/lib/authz";
import {
  resolveGetTiketUseCase,
  resolveUpdateStatusTiketUseCase,
} from "@/application/composition/tiket";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { updateStatusTiketSchema } from "@/shared/validations/tiket.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await requireRole([AppRole.ADMIN, AppRole.SUPER_ADMIN]);
    const { id } = await params;

    const body = await req.json().catch(() => null);
    const parsed = updateStatusTiketSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    // Menegakkan hak akses yang sama seperti GET detail (termasuk SAPA_SDM)
    // sebelum status boleh diubah.
    unwrap(
      await resolveGetTiketUseCase().execute({
        id,
        actor: { userId: session.user.id, role: session.user.role },
      })
    );

    const useCase = resolveUpdateStatusTiketUseCase();
    const tiket = unwrap(
      await useCase.execute({
        id,
        status: parsed.data.status,
        actorId: session.user.id,
      })
    );

    return ok(tiket.toJSON());
  });
}
