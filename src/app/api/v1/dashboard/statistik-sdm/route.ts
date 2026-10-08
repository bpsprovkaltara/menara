/**
 * Modul: API: /api/v1/dashboard/statistik-sdm
 * Tanggung jawab: Route handler REST; auth + use case.
 */

import { requireScoped } from "@/shared/lib/authz";
import { DASHBOARD_ROLES } from "@/shared/lib/roles";
import { resolveRingkasanStatistikSDMUseCase } from "@/application/composition/dashboard";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Ringkasan statistik SDM untuk dashboard. */
export async function GET() {
  return withErrorMapping(async () => {
    const { scope } = await requireScoped(DASHBOARD_ROLES);
    const unitKerjaIds = scope === null ? undefined : scope;

    const useCase = resolveRingkasanStatistikSDMUseCase();
    const data = unwrap(await useCase.execute({ unitKerjaIds }));

    return ok(data);
  });
}
