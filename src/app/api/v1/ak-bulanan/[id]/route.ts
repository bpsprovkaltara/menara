/**
 * Modul: API: /api/v1/ak-bulanan/[id]
 * Tanggung jawab: Route handler REST; auth + use case.
 *
 * AK bulanan dimutasi lewat upsert (POST `/api/v1/ak-bulanan`); rute ini
 * hanya menyediakan DELETE agar admin dapat menghapus baris yang keliru.
 */

import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { resolveDeleteAkBulananUseCase } from "@/application/composition/ak-bulanan";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { noContent } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** DELETE — Menghapus resource. */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorMapping(async () => {
    const session = await requireWrite();

    const { id } = await params;
    unwrap(await resolveDeleteAkBulananUseCase().execute(id, session.user.id));
    return noContent();
  });
}
