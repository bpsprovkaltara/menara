/**
 * Modul: API: /api/v1/penilaian-mutasi/[id]
 * Tanggung jawab: Route handler REST; auth + use case.
 *
 * Penilaian mutasi dibentuk lewat `HitungSkorMutasi`; rute ini hanya DELETE.
 */

import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { resolveDeletePenilaianMutasiUseCase } from "@/application/composition/mutasi";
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
    unwrap(await resolveDeletePenilaianMutasiUseCase().execute(id));
    return noContent();
  });
}
