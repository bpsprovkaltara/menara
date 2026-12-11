/**
 * Modul: API: /api/v1/layanan/tiket/[id]/surat-tugas/kunci
 * Tanggung jawab: POST mengunci naskah ("Siap ditandatangani"), DELETE membuka kuncinya
 * (spec surat tugas §8.3). Hak per objek dan status diperiksa use case.
 */

import { NextRequest } from "next/server";
import { requireSession } from "@/shared/lib/authz";
import {
  resolveBukaKunciSuratTugasUseCase,
  resolveSiapkanSuratTugasUseCase,
} from "@/application/composition/layanan";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";

interface Params {
  params: Promise<{ id: string }>;
}

/** POST — Siapkan untuk tanda tangan. */
export async function POST(_req: NextRequest, ctx: Params) {
  return withErrorMapping(async () => {
    const session = await requireSession();
    const { id } = await ctx.params;
    return ok(
      unwrap(await resolveSiapkanSuratTugasUseCase().execute({ userId: session.user.id, tiketId: id })),
    );
  });
}

/** DELETE — Buka kunci. */
export async function DELETE(_req: NextRequest, ctx: Params) {
  return withErrorMapping(async () => {
    const session = await requireSession();
    const { id } = await ctx.params;
    return ok(
      unwrap(await resolveBukaKunciSuratTugasUseCase().execute({ userId: session.user.id, tiketId: id })),
    );
  });
}
