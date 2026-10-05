/**
 * Modul: API: /api/v1/jabatan/[id]/pengganti
 * Tanggung jawab: Menautkan jabatan lama ke nomenklatur penggantinya.
 */

import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { resolveTetapkanPenggantiJabatanUseCase } from "@/application/composition/jabatan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { tetapkanPenggantiJabatanSchema } from "@/shared/validations/jabatan.validation";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorMapping(async () => {
    await requireWrite();
    const { id } = await params;

    const body = await req.json().catch(() => null);
    const parsed = tetapkanPenggantiJabatanSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const hasil = unwrap(
      await resolveTetapkanPenggantiJabatanUseCase().execute(
        id,
        parsed.data.digantikanOlehId
      )
    );
    return ok(hasil);
  });
}
