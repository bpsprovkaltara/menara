/**
 * Modul: API: /api/v1/periode-perencanaan/[id]
 * Tanggung jawab: Route handler REST; auth + use case fetch periode tunggal.
 */

import { NextRequest } from "next/server";
import { requireRole } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
import { resolveFindPeriodePerencanaanUseCase } from "@/application/composition/periode-perencanaan";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";

type Params = { params: Promise<{ id: string }> };

/** GET — Detail satu periode perencanaan. */
export async function GET(_req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    await requireRole([AppRole.SUPER_ADMIN, AppRole.ADMIN, AppRole.KEPALA]);

    const { id } = await params;
    const useCase = resolveFindPeriodePerencanaanUseCase();
    const periode = unwrap(await useCase.execute(id));
    return ok(periode.toJSON());
  });
}
