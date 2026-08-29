/**
 * Modul: API: /api/v1/jabatan/[id]
 * Tanggung jawab: Aktif/nonaktifkan satu jabatan katalog.
 */

import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { resolveUbahAktifJabatanUseCase } from "@/application/composition/jabatan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { ubahAktifJabatanSchema } from "@/shared/validations/jabatan.validation";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorMapping(async () => {
    await requireWrite();
    const { id } = await params;

    const body = await req.json().catch(() => null);
    const parsed = ubahAktifJabatanSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const hasil = unwrap(
      await resolveUbahAktifJabatanUseCase().execute(id, parsed.data.aktif)
    );
    return ok(hasil);
  });
}
