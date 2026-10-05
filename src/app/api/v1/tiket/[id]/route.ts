/**
 * Modul: API: /api/v1/tiket/[id]
 * Tanggung jawab: Route handler REST; auth + use case.
 *
 * GET — detail 1 tiket beserta thread pesannya. Otorisasi per-tiket
 *       (termasuk pembatasan SAPA_SDM) ditegakkan di use case GetTiket.
 */

import { NextRequest } from "next/server";
import { requireSession } from "@/shared/lib/authz";
import { resolveGetTiketUseCase } from "@/application/composition/tiket";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await requireSession();
    const { id } = await params;

    const useCase = resolveGetTiketUseCase();
    const { tiket, pesan } = unwrap(
      await useCase.execute({
        id,
        actor: { userId: session.user.id, role: session.user.role },
      })
    );

    return ok({
      tiket: tiket.toJSON(),
      pesan: pesan.map((p) => p.toJSON()),
    });
  });
}
