/**
 * Modul: API: /api/v1/jabatan/[id]/alias
 * Tanggung jawab: Tambah ejaan alternatif untuk satu jabatan katalog.
 */

import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { resolveTambahAliasJabatanUseCase } from "@/application/composition/jabatan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { created } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { tambahAliasSchema } from "@/shared/validations/jabatan.validation";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorMapping(async () => {
    await requireWrite();
    const { id } = await params;

    const body = await req.json().catch(() => null);
    const parsed = tambahAliasSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const hasil = unwrap(
      await resolveTambahAliasJabatanUseCase().execute(id, parsed.data.alias)
    );
    return created(hasil);
  });
}
