/**
 * Modul: API: /api/v1/rencana-penugasan/[id]/realisasi
 * Tanggung jawab: Route handler REST; auth + use case realisasi.
 */

import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { resolveRealisasiRencanaPenugasanUseCase } from "@/application/composition/rencana-penugasan";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";

type Params = { params: Promise<{ id: string }> };

/**
 * POST — Realisasikan rencana penugasan jadi PenugasanJabatan nyata
 * (ADMIN/SUPER_ADMIN). Mengubah data kepegawaian; tidak bisa dibatalkan
 * dari UI.
 */
export async function POST(_req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    await requireWrite();

    const { id } = await params;
    const useCase = resolveRealisasiRencanaPenugasanUseCase();
    const result = unwrap(await useCase.execute(id));
    return ok(result);
  });
}
