/**
 * Modul: API: /api/v1/layanan/pemberitahuan
 * Tanggung jawab: GET ringkasan pemberitahuan tiket untuk lonceng (label hanya angka).
 */

import { requireSession } from "@/shared/lib/authz";
import { resolveRingkasanPemberitahuanLayananUseCase } from "@/application/composition/layanan";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Ringkasan pemberitahuan layanan. Membaca sesi, sehingga dinamis. */
export async function GET() {
  return withErrorMapping(async () => {
    const session = await requireSession();
    const data = unwrap(
      await resolveRingkasanPemberitahuanLayananUseCase().execute({
        userId: session.user.id,
      }),
    );
    return ok(data);
  });
}
