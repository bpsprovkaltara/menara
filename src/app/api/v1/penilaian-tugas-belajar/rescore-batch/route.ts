/**
 * Modul: API: /api/v1/penilaian-tugas-belajar/rescore-batch
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { resolveRescoreSemuaTugasBelajarUntukPeriodeUseCase } from "@/application/composition/tugas-belajar";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { rescoreBatchSchema } from "@/shared/validations/rescore-batch.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** POST — Rescore semua penilaian tugas belajar untuk satu periode. */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const s = await requireWrite();
    if (s instanceof NextResponse) return s;

    const body = await req.json().catch(() => null);
    const parsed = rescoreBatchSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveRescoreSemuaTugasBelajarUntukPeriodeUseCase();
    const hasil = unwrap(await useCase.execute(parsed.data.periode));
    return ok(hasil);
  });
}
