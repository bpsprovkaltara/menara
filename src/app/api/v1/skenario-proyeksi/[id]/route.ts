/**
 * Modul: API: /api/v1/skenario-proyeksi/[id]
 * Tanggung jawab: GET skenario + proyeksi terhitung; DELETE skenario.
 */

import { NextRequest } from "next/server";
import { requireSession, requireWrite } from "@/shared/lib/authz";
import {
  resolveHitungSkenarioProyeksiUseCase,
  resolveDeleteSkenarioProyeksiUseCase,
  resolveSkenarioProyeksiRepository,
} from "@/application/composition/skenario-proyeksi";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, noContent } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { NotFoundError } from "@/core/errors/domain-error";

/** GET — Skenario + proyeksi terhitung. */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorMapping(async () => {
    await requireSession();

    const { id } = await params;
    const skenario = await resolveSkenarioProyeksiRepository().findById(id);
    if (!skenario) {
      throw new NotFoundError(`Skenario proyeksi "${id}" tidak ditemukan`);
    }

    const hasil = unwrap(
      await resolveHitungSkenarioProyeksiUseCase().execute({
        pegawaiId: skenario.pegawaiId,
        jenis: skenario.jenis,
        tahunMulai: skenario.tahunMulai,
        bulanMulai: skenario.bulanMulai,
        predikatAsumsiId: skenario.predikatAsumsiId,
        details: skenario.details.map((d) => ({
          tahun: d.tahun,
          bulan: d.bulan,
          predikatSkpId: d.predikatSkpId,
          akManual: d.akManual,
        })),
      })
    );

    return ok({ skenario: skenario.toJSON(), hasil });
  });
}

/** DELETE — Hapus skenario. */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorMapping(async () => {
    await requireWrite();

    const { id } = await params;
    unwrap(await resolveDeleteSkenarioProyeksiUseCase().execute(id));
    return noContent();
  });
}
