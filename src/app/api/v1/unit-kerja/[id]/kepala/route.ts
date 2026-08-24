/**
 * Modul: API: /api/v1/unit-kerja/[id]/kepala
 * Tanggung jawab: Menetapkan atau mencabut kepala satker. Dipisah dari PATCH
 * generik karena kolom ini menentukan scope data role KEPALA — penulisannya
 * wajib melewati validasi penugasan dan tercatat di audit log.
 */

import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { resolveTetapkanKepalaSatkerUseCase } from "@/application/composition/unit-kerja";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { tetapkanKepalaSatkerSchema } from "@/shared/validations/unit-kerja.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

type Params = { params: Promise<{ id: string }> };

/** PUT — Menetapkan kepala satker, atau mencabutnya bila `pegawaiId` null. */
export async function PUT(req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await requireWrite();

    const { id } = await params;
    const body = await req.json().catch(() => null);
    const parsed = tetapkanKepalaSatkerSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveTetapkanKepalaSatkerUseCase();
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
