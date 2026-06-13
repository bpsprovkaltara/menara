/**
 * Modul: API: /api/v1/penugasan-jabatan/[id]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import {
  resolveUpdatePenugasanJabatanUseCase,
  resolveDeletePenugasanJabatanUseCase,
} from "@/application/composition/penugasan-jabatan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { updatePenugasanJabatanSchema } from "@/shared/validations/penugasan-jabatan.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

type Params = { params: Promise<{ id: string }> };

/** PATCH — Memperbarui resource. */
export async function PATCH(req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const s = await requireWrite();
    if (s instanceof NextResponse) return s;

    const { id } = await params;
    const body = await req.json().catch(() => null);
    const parsed = updatePenugasanJabatanSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveUpdatePenugasanJabatanUseCase();
    const penugasan = unwrap(await useCase.execute(id, parsed.data));
    return ok(penugasan.toJSON());
  });
}

/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(_req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const s = await requireWrite();
    if (s instanceof NextResponse) return s;

    const { id } = await params;
    const useCase = resolveDeletePenugasanJabatanUseCase();
    unwrap(await useCase.execute(id));
    return NextResponse.json({ success: true });
  });
}
