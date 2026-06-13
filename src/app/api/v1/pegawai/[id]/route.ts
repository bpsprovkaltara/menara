/**
 * Modul: API: /api/v1/pegawai/[id]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { requireWrite, requireRole } from "@/shared/lib/authz";
import {
  resolveGetPegawaiUseCase,
  resolveUpdatePegawaiUseCase,
  resolveDeletePegawaiUseCase,
} from "@/application/composition/pegawai";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { updatePegawaiSchema } from "@/shared/validations/pegawai.validation";
import { AdminRole } from "@/generated/prisma/client";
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
    const useCase = resolveGetPegawaiUseCase();
    const pegawai = unwrap(await useCase.execute(id));
    return ok(pegawai.toJSON());
  });
}

/** PATCH — Memperbarui resource. */
export async function PATCH(req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const s = await requireWrite();
    if (s instanceof NextResponse) return s;

    const { id } = await params;
    const body = await req.json().catch(() => null);
    const parsed = updatePegawaiSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveUpdatePegawaiUseCase();
    const pegawai = unwrap(await useCase.execute(id, parsed.data));
    return ok(pegawai.toJSON());
  });
}

/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(_req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const s = await requireRole([AdminRole.SUPER_ADMIN, AdminRole.HR_ADMIN]);
    if (s instanceof NextResponse) return s;

    const { id } = await params;
    const useCase = resolveDeletePegawaiUseCase();
    unwrap(await useCase.execute(id));
    return NextResponse.json({ success: true });
  });
}
