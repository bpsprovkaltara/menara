/**
 * Modul: API: /api/v1/layanan/tiket/[id]/permintaan
 * Tanggung jawab: POST membuka permintaan dari konsultasi (R2). Hanya penjawab
 * konsultasi yang masih TERBUKA; aturan diperiksa use case (spec §9.3).
 */

import { NextRequest } from "next/server";
import { requireSession } from "@/shared/lib/authz";
import { resolveBukaPermintaanDariKonsultasiUseCase } from "@/application/composition/layanan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { created } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { bukaPermintaanSchema } from "@/shared/validations/layanan.validation";

interface Params {
  params: Promise<{ id: string }>;
}

/** POST — Buka permintaan dari konsultasi. */
export async function POST(req: NextRequest, ctx: Params) {
  return withErrorMapping(async () => {
    const session = await requireSession();
    const { id } = await ctx.params;
    const parsed = bukaPermintaanSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }
    const hasil = unwrap(
      await resolveBukaPermintaanDariKonsultasiUseCase().execute({
        userId: session.user.id,
        tiketId: id,
        ...parsed.data,
      }),
    );
    return created(hasil);
  });
}
