/**
 * Modul: API: /api/v1/ranking
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/shared/lib/authz";
import { resolveRankingKelayakanUseCase } from "@/application/composition/kelayakan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { rankingKelayakanSchema } from "@/shared/validations/kelayakan.validation";
import { AdminRole } from "@/generated/prisma/client";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Ranking kelayakan per modul + periode. */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    const s = await requireRole([AdminRole.SUPER_ADMIN, AdminRole.HR_ADMIN, AdminRole.HR_VIEWER]);
    if (s instanceof NextResponse) return s;

    const parsed = rankingKelayakanSchema.safeParse(
      Object.fromEntries(req.nextUrl.searchParams)
    );
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveRankingKelayakanUseCase();
    const data = unwrap(await useCase.execute(parsed.data.modul, parsed.data.periode));

    return ok(data);
  });
}
