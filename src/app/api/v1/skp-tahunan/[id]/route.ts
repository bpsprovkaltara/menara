/**
 * Modul: API: /api/v1/skp-tahunan/[id]
 * Tanggung jawab: Route handler REST; auth + use case.
 *
 * SKP tahunan dimutasi lewat upsert (POST `/api/v1/skp-tahunan`); rute ini
 * hanya menyediakan DELETE agar admin dapat membatalkan baris yang keliru.
 */

import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { resolveDeleteSkpTahunanUseCase } from "@/application/composition/skp-tahunan";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { noContent } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** DELETE — Menghapus resource. */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorMapping(async () => {
    await requireWrite();

    const { id } = await params;
    unwrap(await resolveDeleteSkpTahunanUseCase().execute(id));
    return noContent();
  });
}
