/**
 * Modul: API: /api/v1/unit-kerja/[id]/slot-kepala
 * Tanggung jawab: Menandai formasi mana pada satker ini yang merupakan jabatan
 * kepala satker. Terpisah dari PATCH generik karena penanda inilah yang
 * menentukan baris peta jabatan mana yang boleh memicu penetapan kepala.
 */

import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { resolveTandaiSlotKepalaUseCase } from "@/application/composition/unit-kerja";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { tandaiSlotKepalaSchema } from "@/shared/validations/unit-kerja.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

type Params = { params: Promise<{ id: string }> };

/** PUT — Menandai (atau mencabut, bila `formasiJabatanId` null) slot kepala. */
export async function PUT(req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await requireWrite();

    const { id } = await params;
    const body = await req.json().catch(() => null);
    const parsed = tandaiSlotKepalaSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveTandaiSlotKepalaUseCase();
    const unitKerja = unwrap(
      await useCase.execute({
        unitKerjaId: id,
        formasiJabatanId: parsed.data.formasiJabatanId,
        actorId: session.user.id,
      })
    );
    return ok(unitKerja.toJSON());
  });
}
