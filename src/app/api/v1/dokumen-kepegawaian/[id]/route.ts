/**
 * Modul: API: /api/v1/dokumen-kepegawaian/[id]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { requireWrite } from "@/shared/lib/authz";
import {
  resolveGetDokumenKepegawaianUseCase,
  resolveUpdateDokumenKepegawaianUseCase,
  resolveDeleteDokumenKepegawaianUseCase,
} from "@/application/composition/dokumen-kepegawaian";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { updateDokumenKepegawaianSchema } from "@/shared/validations/dokumen-kepegawaian.validation";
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
    const useCase = resolveGetDokumenKepegawaianUseCase();
    const dokumen = unwrap(await useCase.execute(id));
    return ok(dokumen.toJSON());
  });
}

/** PATCH — Memperbarui resource. */
export async function PATCH(req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const s = await requireWrite();
    if (s instanceof NextResponse) return s;

    const { id } = await params;
    const body = await req.json().catch(() => null);
    const parsed = updateDokumenKepegawaianSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveUpdateDokumenKepegawaianUseCase();
    const dokumen = unwrap(await useCase.execute(id, parsed.data));
    return ok(dokumen.toJSON());
  });
}

/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(_req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const s = await requireWrite();
    if (s instanceof NextResponse) return s;

    const { id } = await params;
    const useCase = resolveDeleteDokumenKepegawaianUseCase();
    unwrap(await useCase.execute(id));
    return NextResponse.json({ success: true });
  });
}
