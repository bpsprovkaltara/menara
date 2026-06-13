/**
 * Modul: API: /api/v1/unit-kerja
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { requireWrite } from "@/shared/lib/authz";
import {
  resolveListUnitKerjaUseCase,
  resolveCreateUnitKerjaUseCase,
} from "@/application/composition/unit-kerja";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, created } from "@/interface-adapters/http/api-response";
import {
  listUnitKerjaSchema,
  createUnitKerjaSchema,
} from "@/shared/validations/unit-kerja.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Daftar/filter resource. */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const parsed = listUnitKerjaSchema.safeParse(Object.fromEntries(searchParams));
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveListUnitKerjaUseCase();
    const { data, total } = unwrap(await useCase.execute(parsed.data));

    return ok(data.map((u) => u.toJSON()), { total });
  });
}

/** POST — Membuat resource. */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const s = await requireWrite();
    if (s instanceof NextResponse) return s;

    const body = await req.json().catch(() => null);
    const parsed = createUnitKerjaSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveCreateUnitKerjaUseCase();
    const unitKerja = unwrap(await useCase.execute({
      ...parsed.data,
      createdById: s.user.id,
    }));

    return created(unitKerja.toJSON());
  });
}
