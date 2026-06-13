/**
 * Modul: API: /api/v1/pegawai/[id]/proyeksi-pak
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { resolveHitungProyeksiPAKUseCase } from "@/application/composition/pak";
import { ValidationError } from "@/application/errors/ValidationError";
import { AuthorizationError } from "@/application/errors/AuthorizationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { tahunQuerySchema } from "@/shared/validations/pak.validation";
import { AdminRole } from "@/generated/prisma/client";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Proyeksi PAK satu pegawai untuk satu tahun. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    // EMPLOYEE hanya boleh melihat proyeksi PAK miliknya sendiri
    if (
      session.user.role === AdminRole.EMPLOYEE &&
      id !== session.user.pegawaiId
    ) {
      throw new AuthorizationError("Forbidden");
    }

    const parsed = tahunQuerySchema.safeParse(
      Object.fromEntries(req.nextUrl.searchParams)
    );
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const tahun = parsed.data.tahun ?? new Date().getFullYear();
    const useCase = resolveHitungProyeksiPAKUseCase();
    const data = unwrap(await useCase.execute(id, tahun));

    return ok(data);
  });
}
