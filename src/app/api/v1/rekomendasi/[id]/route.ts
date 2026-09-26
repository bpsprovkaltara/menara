/**
 * Modul: API: /api/v1/rekomendasi/[id]
 * Tanggung jawab: DELETE rekomendasi KEPALA. Scope-checked di use case.
 */

import { NextRequest } from "next/server";
import { requireRole, resolveUnitScopeForSession } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/enums";
import { resolveDeleteRekomendasiKepalaUseCase } from "@/application/composition/rekomendasi";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { noContent } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";

type Params = { params: Promise<{ id: string }> };

/** DELETE — Hapus rekomendasi (KEPALA atau SUPER_ADMIN). */
export async function DELETE(_req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await requireRole([AppRole.SUPER_ADMIN, AppRole.KEPALA]);
    const { id } = await params;

    const allowedUnitIds = await resolveUnitScopeForSession(session);
    const useCase = resolveDeleteRekomendasiKepalaUseCase();
    unwrap(
      await useCase.execute({
        id,
        actorId: session.user.id,
        allowedUnitIds,
        pengusulId:
          session.user.role === AppRole.SUPER_ADMIN
            ? null
            : (session.user.pegawaiId ?? ""),
      })
    );

    return noContent();
  });
}
