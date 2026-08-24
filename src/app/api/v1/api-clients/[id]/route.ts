/**
 * Modul: API: /api/v1/api-clients/[id]
 * Tanggung jawab: Pencabutan API key (SUPER_ADMIN).
 */

import { resolveRevokeApiClientUseCase } from "@/application/composition/api-client";
import { AppRole } from "@/generated/prisma/client";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { requireRole } from "@/shared/lib/authz";

type Params = { params: Promise<{ id: string }> };

/** DELETE — Cabut key. Baris dipertahankan agar jejak audit tidak hilang. */
export async function DELETE(_req: Request, { params }: Params) {
  return withErrorMapping(async () => {
    await requireRole([AppRole.SUPER_ADMIN]);
    const { id } = await params;
    return ok(unwrap(await resolveRevokeApiClientUseCase().execute(id)));
  });
}
