/**
 * Modul: API: /api/v1/layanan/tiket/[id]/balasan
 * Tanggung jawab: POST membalas tiket terbuka (pemilik atau penjawab).
 */

import { NextRequest } from "next/server";
import { requireSession } from "@/shared/lib/authz";
import { resolveBalasTiketUseCase } from "@/application/composition/layanan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { created } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { balasTiketSchema } from "@/shared/validations/layanan.validation";

interface Params {
  params: Promise<{ id: string }>;
}

/** POST — Balas tiket. */
export async function POST(req: NextRequest, ctx: Params) {
  return withErrorMapping(async () => {
    const session = await requireSession();
    const { id } = await ctx.params;
    const parsed = balasTiketSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }
    const hasil = unwrap(
      await resolveBalasTiketUseCase().execute({
        userId: session.user.id,
        tiketId: id,
        ...parsed.data,
      }),
    );
    return created(hasil);
  });
}
