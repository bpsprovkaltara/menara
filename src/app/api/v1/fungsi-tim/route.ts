/**
 * Modul: API: /api/v1/fungsi-tim
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 * GET: requireDashboardRead (KEPALA baca untuk filter UI). POST: requireWrite.
 */

import { NextRequest } from "next/server";
import { requireDashboardRead, requireWrite } from "@/shared/lib/authz";
import {
  resolveListFungsiTimUseCase,
  resolveCreateFungsiTimUseCase,
} from "@/application/composition/tim-kerja";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, created } from "@/interface-adapters/http/api-response";
import {
  createFungsiTimSchema,
} from "@/shared/validations/tim-kerja.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Daftar fungsi tim. */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    await requireDashboardRead();

    const q = req.nextUrl.searchParams.get("q") ?? undefined;
    const useCase = resolveListFungsiTimUseCase();
    const list = unwrap(await useCase.execute({ search: q }));

    return ok(list.map((f) => f.toJSON()));
  });
}

/** POST — Membuat fungsi tim. */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    await requireWrite();

    const body = await req.json().catch(() => null);
    const parsed = createFungsiTimSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveCreateFungsiTimUseCase();
    const fungsi = unwrap(await useCase.execute(parsed.data));

    return created(fungsi.toJSON());
  });
}
