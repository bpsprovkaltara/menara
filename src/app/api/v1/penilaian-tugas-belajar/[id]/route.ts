/**
 * Modul: API: /api/v1/penilaian-tugas-belajar/[id]
 * Tanggung jawab: Route handler REST; auth + use case.
 *
 * Penilaian tugas belajar dibentuk lewat `HitungSkorTugasBelajar`; DELETE saja.
 */

import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { resolveDeletePenilaianTugasBelajarUseCase } from "@/application/composition/tugas-belajar";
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
    unwrap(await resolveDeletePenilaianTugasBelajarUseCase().execute(id));
    return noContent();
  });
}
