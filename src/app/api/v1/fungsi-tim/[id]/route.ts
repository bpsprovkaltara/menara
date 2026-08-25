/**
 * Modul: API: /api/v1/fungsi-tim/[id]
 * Tanggung jawab: Route handler REST PATCH/DELETE; requireWrite.
 */

import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import {
  resolveUpdateFungsiTimUseCase,
  resolveDeleteFungsiTimUseCase,
} from "@/application/composition/tim-kerja";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, noContent } from "@/interface-adapters/http/api-response";
import { updateFungsiTimSchema } from "@/shared/validations/tim-kerja.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

interface Params {
  params: Promise<{ id: string }>;
}

/** PATCH — Memperbarui fungsi tim (nama/deskripsi/sortOrder; kode tidak dapat diubah). */
export async function PATCH(req: NextRequest, ctx: Params) {
  return withErrorMapping(async () => {
    await requireWrite();

    const { id } = await ctx.params;
    const body = await req.json().catch(() => null);
    const parsed = updateFungsiTimSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveUpdateFungsiTimUseCase();
    const fungsi = unwrap(await useCase.execute({ id, ...parsed.data }));

    return ok(fungsi.toJSON());
  });
}

/** DELETE — Menghapus (soft) fungsi tim. Masih dipakai tim → 409. */
export async function DELETE(_req: NextRequest, ctx: Params) {
  return withErrorMapping(async () => {
    await requireWrite();

    const { id } = await ctx.params;
    const useCase = resolveDeleteFungsiTimUseCase();
    unwrap(await useCase.execute({ id }));

    return noContent();
  });
}
