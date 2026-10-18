/**
 * Modul: API: /api/v1/layanan/tiket/[id]/dibaca
 * Tanggung jawab: POST menandai tiket dibaca oleh pembaca yang berhak.
 */

import { NextRequest } from "next/server";
import { requireSession } from "@/shared/lib/authz";
import { resolveTandaiTiketDibacaUseCase } from "@/application/composition/layanan";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { noContent } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";

interface Params {
  params: Promise<{ id: string }>;
}

/** POST — Tandai dibaca. */
export async function POST(_req: NextRequest, ctx: Params) {
  return withErrorMapping(async () => {
    const session = await requireSession();
    const { id } = await ctx.params;
    unwrap(
      await resolveTandaiTiketDibacaUseCase().execute({
        userId: session.user.id,
        tiketId: id,
      }),
    );
    return noContent();
  });
}
