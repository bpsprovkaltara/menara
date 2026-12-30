/**
 * Modul: API: /api/v1/layanan/tiket/[id]/status
 * Tanggung jawab: POST mengubah status tiket (R1: konsultasi → SELESAI oleh penjawab).
 */

import { NextRequest } from "next/server";
import { requireSession } from "@/shared/lib/authz";
import { resolveUbahStatusTiketUseCase } from "@/application/composition/layanan";
import { kirimPesanWaDiLatar } from "@/interface-adapters/http/kirim-pesan-wa";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { ubahStatusTiketSchema } from "@/shared/validations/layanan.validation";

interface Params {
  params: Promise<{ id: string }>;
}

/** POST — Ubah status tiket. */
export async function POST(req: NextRequest, ctx: Params) {
  return withErrorMapping(async () => {
    const session = await requireSession();
    const { id } = await ctx.params;
    const parsed = ubahStatusTiketSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }
    const hasil = unwrap(
      await resolveUbahStatusTiketUseCase().execute({
        userId: session.user.id,
        tiketId: id,
        ...parsed.data,
      }),
    );
    kirimPesanWaDiLatar();
    return ok(hasil);
  });
}
