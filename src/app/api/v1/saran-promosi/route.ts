/**
 * Modul: API: /api/v1/saran-promosi
 * Tanggung jawab: Route handler REST read-only; auth + scope KEPALA + use case.
 * Saran promosi diturunkan dari proyeksi kecukupan angka kredit (Stage 4,
 * ADR 2026-08-03) — tidak pernah menulis apa pun.
 */

import { requireRole, resolveUnitScopeForSession } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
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
    const session = await requireRole([
      AppRole.SUPER_ADMIN,
      AppRole.ADMIN,
      AppRole.KEPALA,
    ]);

    const unitKerjaIds = await resolveUnitScopeForSession(session);
    const useCase = resolveSaranPromosiUseCase();
    const items = unwrap(
      await useCase.execute({
        ...(unitKerjaIds !== null && { unitKerjaIds }),
      })
    );

    return ok(items);
  });
}
