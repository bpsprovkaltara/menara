/**
 * Modul: API: /api/v1/unit-kerja/[id]/kepala
 * Tanggung jawab: Menetapkan atau mencabut kepala unit (satker atau
 * Bagian/Subbagian). Dipisah dari PATCH generik karena kolom ini menentukan
 * scope data role KEPALA — penulisannya wajib melewati validasi kelayakan dan
 * tercatat di audit log.
 */

import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { resolveTetapkanKepalaUnitUseCase } from "@/application/composition/unit-kerja";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { tetapkanKepalaUnitSchema } from "@/shared/validations/unit-kerja.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

type Params = { params: Promise<{ id: string }> };

/** PUT — Menetapkan kepala unit, atau mencabutnya bila `pegawaiId` null. */
export async function PUT(req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await requireWrite();

    const { id } = await params;
    const body = await req.json().catch(() => null);
    const parsed = tetapkanKepalaUnitSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveTetapkanKepalaUnitUseCase();
    const unitKerja = unwrap(
      await useCase.execute({
        unitKerjaId: id,
        pegawaiId: parsed.data.pegawaiId,
        actorId: session.user.id,
      })
    );
    return ok(unitKerja.toJSON());
  });
}
