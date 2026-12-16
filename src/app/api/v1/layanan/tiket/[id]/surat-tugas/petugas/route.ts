/**
 * Modul: API: /api/v1/layanan/tiket/[id]/surat-tugas/petugas
 * Tanggung jawab: PATCH sunting surat tugas oleh petugas penjawab selagi DIPROSES dan belum
 * dikunci (spec surat tugas §8.2). Pemohon memakai route induk dan tidak menulis sisi petugas.
 */

import { NextRequest } from "next/server";
import { requireSession } from "@/shared/lib/authz";
import { resolveSuntingSuratTugasPetugasUseCase } from "@/application/composition/layanan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { suratTugasPetugasSchema } from "@/shared/validations/surat-tugas.validation";

interface Params {
  params: Promise<{ id: string }>;
}

/** PATCH — Sunting surat tugas sebagai petugas. */
export async function PATCH(req: NextRequest, ctx: Params) {
  return withErrorMapping(async () => {
    const session = await requireSession();
    const { id } = await ctx.params;
    const parsed = suratTugasPetugasSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }
    const hasil = unwrap(
      await resolveSuntingSuratTugasPetugasUseCase().execute({
        userId: session.user.id,
        tiketId: id,
        isian: parsed.data,
      }),
    );
    return ok(hasil);
  });
}
