/**
 * Modul: API: /api/v1/penetapan-pak/[id]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { requireWrite } from "@/shared/lib/authz";
import {
  resolveGetPenetapanPakUseCase,
  resolveUpdatePenetapanPakUseCase,
  resolveDeletePenetapanPakUseCase,
} from "@/application/composition/penetapan-pak";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { updatePenetapanPakSchema } from "@/shared/validations/penetapan-pak.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

type Params = { params: Promise<{ id: string }> };

/** GET — Detail satu resource. */
export async function GET(_req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const useCase = resolveGetPenetapanPakUseCase();
    const penetapan = unwrap(await useCase.execute(id));
    return ok(penetapan.toJSON());
  });
}

/** PATCH — Memperbarui resource. */
export async function PATCH(req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const s = await requireWrite();
    if (s instanceof NextResponse) return s;

    const { id } = await params;
    const body = await req.json().catch(() => null);
    const parsed = updatePenetapanPakSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveUpdatePenetapanPakUseCase();
    const penetapan = unwrap(await useCase.execute(id, parsed.data));
    return ok(penetapan.toJSON());
  });
}

/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(_req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const s = await requireWrite();
    if (s instanceof NextResponse) return s;

    const { id } = await params;
    const useCase = resolveDeletePenetapanPakUseCase();
    unwrap(await useCase.execute(id));
    return NextResponse.json({ success: true });
  });
}
