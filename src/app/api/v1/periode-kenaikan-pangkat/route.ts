/**
 * Modul: API: /api/v1/periode-kenaikan-pangkat
 * Tanggung jawab: Daftar periode KP (GET) + upsert periode KP (POST).
 */

import { NextRequest } from "next/server";
import { requireSession, requireWrite } from "@/shared/lib/authz";
import {
  resolveListPeriodeKenaikanPangkatUseCase,
  resolveUpsertPeriodeKenaikanPangkatUseCase,
} from "@/application/composition/periode-kp";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, created } from "@/interface-adapters/http/api-response";
import {
  listPeriodeKenaikanPangkatSchema,
  upsertPeriodeKenaikanPangkatSchema,
} from "@/shared/validations/periode-kp.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Daftar periode kenaikan pangkat. */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    await requireSession();

    const parsed = listPeriodeKenaikanPangkatSchema.safeParse(
      Object.fromEntries(req.nextUrl.searchParams)
    );
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const list = unwrap(
      await resolveListPeriodeKenaikanPangkatUseCase().execute(parsed.data)
    );
    return ok(list.map((p) => p.toJSON()));
  });
}

/** POST — Buat atau perbarui periode kenaikan pangkat. */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await requireWrite();

    const body = await req.json().catch(() => null);
    const parsed = upsertPeriodeKenaikanPangkatSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const saved = unwrap(
      await resolveUpsertPeriodeKenaikanPangkatUseCase().execute({
        ...parsed.data,
        createdBy: session.user.id,
      })
    );
    return created(saved.toJSON());
  });
}
