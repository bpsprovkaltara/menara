/**
 * Modul: API: /api/v1/jabatan-penugasan
 * Tanggung jawab: Route handler REST katalog jabatan penugasan.
 * GET: requireDashboardRead (KEPALA baca untuk filter UI). POST: requireWrite.
 */

import { NextRequest } from "next/server";
import { requireDashboardRead, requireWrite } from "@/shared/lib/authz";
import {
  resolveListJabatanPenugasanUseCase,
  resolveCreateJabatanPenugasanUseCase,
} from "@/application/composition/jabatan-penugasan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, created } from "@/interface-adapters/http/api-response";
import { createJabatanPenugasanSchema } from "@/shared/validations/tim-kerja.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Daftar jabatan penugasan. */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    await requireDashboardRead();

    const q = req.nextUrl.searchParams.get("q") ?? undefined;
    const useCase = resolveListJabatanPenugasanUseCase();
    const list = unwrap(await useCase.execute({ search: q }));

    return ok(list.map((item) => item.toJSON()));
  });
}

/** POST — Membuat jabatan penugasan. */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    await requireWrite();

    const body = await req.json().catch(() => null);
    const parsed = createJabatanPenugasanSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveCreateJabatanPenugasanUseCase();
    const jabatan = unwrap(await useCase.execute(parsed.data));

    return created(jabatan.toJSON());
  });
}
