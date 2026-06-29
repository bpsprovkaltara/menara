/**
 * Modul: API: /api/v1/periode-kenaikan-pangkat/[id]
 * Tanggung jawab: GET satu periode; PATCH update; DELETE hapus.
 */

import { NextRequest } from "next/server";
import { requireSession, requireWrite } from "@/shared/lib/authz";
import {
  resolvePeriodeKenaikanPangkatRepository,
  resolveUpsertPeriodeKenaikanPangkatUseCase,
  resolveDeletePeriodeKenaikanPangkatUseCase,
} from "@/application/composition/periode-kp";
import { ValidationError } from "@/application/errors/ValidationError";
import { NotFoundError } from "@/core/errors/domain-error";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, noContent } from "@/interface-adapters/http/api-response";
import { upsertPeriodeKenaikanPangkatSchema } from "@/shared/validations/periode-kp.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Satu periode kenaikan pangkat. */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorMapping(async () => {
    await requireSession();
    const { id } = await params;
    const periode = await resolvePeriodeKenaikanPangkatRepository().findById(id);
    if (!periode) throw new NotFoundError(`Periode "${id}" tidak ditemukan`);
    return ok(periode.toJSON());
  });
}

/** PATCH — Perbarui periode kenaikan pangkat. */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorMapping(async () => {
    const session = await requireWrite();
    const { id } = await params;

    const body = await req.json().catch(() => null);
    const parsed = upsertPeriodeKenaikanPangkatSchema.safeParse({ ...body, id });
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const saved = unwrap(
      await resolveUpsertPeriodeKenaikanPangkatUseCase().execute({
        ...parsed.data,
        createdBy: session.user.id,
      })
    );
    return ok(saved.toJSON());
  });
}

/** DELETE — Hapus periode kenaikan pangkat. */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorMapping(async () => {
    await requireWrite();
    const { id } = await params;
    unwrap(await resolveDeletePeriodeKenaikanPangkatUseCase().execute(id));
    return noContent();
  });
}
