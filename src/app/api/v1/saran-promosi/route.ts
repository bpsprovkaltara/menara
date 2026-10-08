/**
 * Modul: API: /api/v1/saran-promosi
 * Tanggung jawab: Route handler REST read-only; auth + scope KEPALA + use case.
 * Saran promosi diturunkan dari proyeksi kecukupan angka kredit (Stage 4,
 * ADR 2026-08-03) — tidak pernah menulis apa pun.
 */

import { requireScoped } from "@/shared/lib/authz";
import { DASHBOARD_ROLES } from "@/shared/lib/roles";
import { resolveSaranPromosiUseCase } from "@/application/composition/abk";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";

/**
 * GET — Daftar saran promosi, berscope ke unit KEPALA (`pegawai.unitKerjaId`).
 * SUPER_ADMIN/ADMIN tanpa batas.
 */
export async function GET() {
  return withErrorMapping(async () => {
    const { scope: unitKerjaIds } = await requireScoped(DASHBOARD_ROLES);

    const useCase = resolveSaranPromosiUseCase();
    const items = unwrap(
      await useCase.execute({
        ...(unitKerjaIds !== null && { unitKerjaIds }),
      })
    );

    return ok(items);
  });
}
