/**
 * Modul: API: /api/v1/dashboard/statistik-sdm
 * Tanggung jawab: Route handler REST; auth + use case.
 */

import { AppRole } from "@/generated/prisma/client";
import { requireRole } from "@/shared/lib/authz";
import { prisma } from "@/infrastructure/database/prisma/client";
import { resolveRingkasanStatistikSDMUseCase } from "@/application/composition/dashboard";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveKepalaUnitScope } from "@/shared/lib/kepala-scope";

/** GET — Ringkasan statistik SDM untuk dashboard. */
export async function GET() {
  return withErrorMapping(async () => {
    const session = await requireRole([AppRole.SUPER_ADMIN, AppRole.ADMIN, AppRole.KEPALA]);
    const scopedUnitIds =
      session.user.role === AppRole.KEPALA
        ? await resolveKepalaUnitScope(prisma, session.user.pegawaiId)
        : undefined;

    const useCase = resolveRingkasanStatistikSDMUseCase();
    const data = unwrap(await useCase.execute({ unitKerjaIds: scopedUnitIds }));

    return ok(data);
  });
}
