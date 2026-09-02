/**
 * Modul: API: /api/v1/jabatan-penugasan/[id]
 * Tanggung jawab: Route handler REST PATCH/DELETE; requireWrite.
 */

import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import {
  resolveUpdateJabatanPenugasanUseCase,
  resolveDeleteJabatanPenugasanUseCase,
} from "@/application/composition/jabatan-penugasan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, noContent } from "@/interface-adapters/http/api-response";
import { updateJabatanPenugasanSchema } from "@/shared/validations/tim-kerja.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

interface Params {
  params: Promise<{ id: string }>;
}

/** PATCH — Memperbarui jabatan penugasan (nama/deskripsi/sortOrder; kode tidak dapat diubah). */
export async function PATCH(req: NextRequest, ctx: Params) {
  return withErrorMapping(async () => {
    await requireWrite();

    const { id } = await ctx.params;
    const body = await req.json().catch(() => null);
    const parsed = updateJabatanPenugasanSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveUpdateJabatanPenugasanUseCase();
    const jabatan = unwrap(await useCase.execute({ id, ...parsed.data }));

    return ok(jabatan.toJSON());
  });
}

/** DELETE — Menghapus (soft) jabatan penugasan. Masih dipakai slot tim → 409. */
export async function DELETE(_req: NextRequest, ctx: Params) {
  return withErrorMapping(async () => {
    await requireWrite();

    const { id } = await ctx.params;
    const useCase = resolveDeleteJabatanPenugasanUseCase();
    unwrap(await useCase.execute({ id }));

    return noContent();
  });
}
