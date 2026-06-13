/**
 * Modul: API: /api/v1/penetapan-pak
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from "next/server";
import { requireRole, requireWrite } from "@/shared/lib/authz";
import {
  resolveListPenetapanPakUseCase,
  resolveCreatePenetapanPakUseCase,
} from "@/application/composition/penetapan-pak";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, created } from "@/interface-adapters/http/api-response";
import { AdminRole } from "@/generated/prisma/client";
import {
  listPenetapanPakSchema,
  createPenetapanPakSchema,
} from "@/shared/validations/penetapan-pak.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Daftar/filter resource. */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    const s = await requireRole([AdminRole.SUPER_ADMIN, AdminRole.HR_ADMIN, AdminRole.HR_VIEWER]);
    if (s instanceof NextResponse) return s;

    const { searchParams } = req.nextUrl;
    const parsed = listPenetapanPakSchema.safeParse(
      Object.fromEntries(searchParams)
    );
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveListPenetapanPakUseCase();
    const { data, total } = unwrap(await useCase.execute(parsed.data));

    return ok(data.map((p) => p.toJSON()), { total });
  });
}

/** POST — Membuat resource. */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const s = await requireWrite();
    if (s instanceof NextResponse) return s;

    const body = await req.json().catch(() => null);
    const parsed = createPenetapanPakSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveCreatePenetapanPakUseCase();
    const penetapan = unwrap(await useCase.execute(parsed.data));
    return created(penetapan.toJSON());
  });
}
