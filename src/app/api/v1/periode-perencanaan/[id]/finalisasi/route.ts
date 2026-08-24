/**
 * Modul: API: /api/v1/periode-perencanaan/[id]/finalisasi
 * Tanggung jawab: Route handler REST; auth + use case finalisasi periode.
 */

import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { resolveFinalisasiPeriodePerencanaanUseCase } from "@/application/composition/periode-perencanaan";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";

type Params = { params: Promise<{ id: string }> };

/**
 * POST — Finalisasi periode (ADMIN/SUPER_ADMIN). Mengunci rencana periode
 * ini sebagai baseline untuk periode berikutnya — BUKAN realisasi, tidak
 * menyentuh data pegawai nyata.
 */
export async function POST(_req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await requireWrite();

    const { id } = await params;
    const useCase = resolveFinalisasiPeriodePerencanaanUseCase();
    const periode = unwrap(
      await useCase.execute({ periodeId: id, olehId: session.user.id })
    );
    return ok(periode.toJSON());
  });
}
