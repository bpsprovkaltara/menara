/**
 * Modul: API: /api/v1/unit-kerja/[id]/jabatan-kabag-umum
 * Tanggung jawab: Menunjuk atau mengosongkan jabatan Kepala Bagian Umum pada
 * satker provinsi. Dipisah dari PATCH generik karena penulisannya wajib
 * tercatat di audit log dan menolak satker kabupaten/kota.
 */

import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { resolveTetapkanJabatanKabagUmumUseCase } from "@/application/composition/unit-kerja";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { tetapkanJabatanKabagUmumSchema } from "@/shared/validations/unit-kerja.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

type Params = { params: Promise<{ id: string }> };

/** PUT — Menunjuk jabatan Kepala Bagian Umum, atau mengosongkannya bila `jabatanId` null. */
export async function PUT(req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await requireWrite();

    const { id } = await params;
    const body = await req.json().catch(() => null);
    const parsed = tetapkanJabatanKabagUmumSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const hasil = unwrap(
      await resolveTetapkanJabatanKabagUmumUseCase().execute({
        unitKerjaId: id,
        jabatanId: parsed.data.jabatanId,
        actorId: session.user.id,
      })
    );
    return ok(hasil);
  });
}
