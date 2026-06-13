/**
 * Modul: API: /api/internal/pegawai/[id]
 * Tanggung jawab: Endpoint service-to-service; fetch satu pegawai by ID.
 */

import { NextRequest } from "next/server";
import { resolveGetPegawaiUseCase } from "@/application/composition/pegawai";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Detail satu pegawai untuk konsumen internal. */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorMapping(async () => {
    const { id } = await params;
    const useCase = resolveGetPegawaiUseCase();
    const pegawai = unwrap(await useCase.execute(id));
    return ok(pegawai.toJSON());
  });
}
