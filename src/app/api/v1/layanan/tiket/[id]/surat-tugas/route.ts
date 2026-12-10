/**
 * Modul: API: /api/v1/layanan/tiket/[id]/surat-tugas
 * Tanggung jawab: PATCH data surat tugas oleh pemohon selagi TERBUKA. Hak per
 * objek dan status diperiksa use case.
 */

import { NextRequest } from "next/server";
import { requireSession } from "@/shared/lib/authz";
import { resolveUbahSuratTugasUseCase } from "@/application/composition/layanan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { suratTugasSchema } from "@/shared/validations/surat-tugas.validation";

interface Params {
  params: Promise<{ id: string }>;
}

/** PATCH — Ubah data surat tugas. */
export async function PATCH(req: NextRequest, ctx: Params) {
  return withErrorMapping(async () => {
    const session = await requireSession();
    const { id } = await ctx.params;
    const parsed = suratTugasSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }
    const hasil = unwrap(
      await resolveUbahSuratTugasUseCase().execute({
        userId: session.user.id,
        tiketId: id,
        suratTugas: parsed.data,
      }),
    );
    return ok(hasil);
  });
}
