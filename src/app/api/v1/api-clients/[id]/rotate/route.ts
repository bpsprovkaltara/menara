/**
 * Modul: API: /api/v1/api-clients/[id]/rotate
 * Tanggung jawab: Rotasi API key (SUPER_ADMIN).
 */

import { resolveRotateApiClientKeyUseCase } from "@/application/composition/api-client";
import { AppRole } from "@/generated/prisma/client";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { requireRole } from "@/shared/lib/authz";

type Params = { params: Promise<{ id: string }> };

/**
 * POST — Putar key. Memutus: key lama langsung tidak berlaku, jadi konsumen
 * harus memasang key baru pada saat yang sama.
 */
export async function POST(_req: Request, { params }: Params) {
  return withErrorMapping(async () => {
    await requireRole([AppRole.SUPER_ADMIN]);
    const { id } = await params;
    return ok(unwrap(await resolveRotateApiClientKeyUseCase().execute(id)));
  });
}
