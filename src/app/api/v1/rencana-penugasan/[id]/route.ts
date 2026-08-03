/**
 * Modul: API: /api/v1/rencana-penugasan/[id]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import {
  resolveUpdateRencanaPenugasanUseCase,
  resolveDeleteRencanaPenugasanUseCase,
} from "@/application/composition/rencana-penugasan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, noContent } from "@/interface-adapters/http/api-response";
import { updateRencanaPenugasanSchema } from "@/shared/validations/rencana-penugasan.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

type Params = { params: Promise<{ id: string }> };

/** PATCH — Memperbarui rencana penugasan (ADMIN/SUPER_ADMIN). */
export async function PATCH(req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    await requireWrite();

    const { id } = await params;
    const body = await req.json().catch(() => null);
    const parsed = updateRencanaPenugasanSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveUpdateRencanaPenugasanUseCase();
    const rencana = unwrap(await useCase.execute(id, parsed.data));
    return ok(rencana.toJSON());
  });
}

/** DELETE — Hapus rencana penugasan (soft delete). ADMIN/SUPER_ADMIN. */
export async function DELETE(_req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    await requireWrite();

    const { id } = await params;
    const useCase = resolveDeleteRencanaPenugasanUseCase();
    unwrap(await useCase.execute(id));
    return noContent();
  });
}
