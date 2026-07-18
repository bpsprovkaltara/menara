/**
 * Modul: API: /api/v1/notifikasi
 * Tanggung jawab: Ringkasan notifikasi in-app DERIVED untuk lonceng topbar.
 */

import { requireDashboardRead, resolveUnitScopeForSession } from "@/shared/lib/authz";
import { resolveNotifikasiRingkasanUseCase } from "@/application/composition/dashboard";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Ringkasan notifikasi, berscope ke unit KEPALA (SUPER_ADMIN/ADMIN tanpa batas). */
export async function GET() {
  return withErrorMapping(async () => {
    const session = await requireDashboardRead();
    const unitKerjaIds = await resolveUnitScopeForSession(session);

    const data = unwrap(
      await resolveNotifikasiRingkasanUseCase().execute({
        role: session.user.role,
        unitKerjaIds,
      })
    );

    return ok(data);
  });
}
