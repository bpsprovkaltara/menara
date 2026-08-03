/**
 * Modul: API: /api/v1/rencana-penugasan
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest } from "next/server";
import { requireRole, requireWrite, resolveUnitScopeForSession } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
import {
  resolveListRencanaPenugasanUseCase,
  resolveCreateRencanaPenugasanUseCase,
} from "@/application/composition/rencana-penugasan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, created } from "@/interface-adapters/http/api-response";
import {
  listRencanaPenugasanSchema,
  createRencanaPenugasanSchema,
} from "@/shared/validations/rencana-penugasan.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

/**
 * GET — Daftar rencana penugasan, berscope ke unit KEPALA (aturan satu
 * ujung: formasi.satkerId ATAU pegawai.unitKerjaId). SUPER_ADMIN/ADMIN
 * tanpa batas.
 */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await requireRole([
      AppRole.SUPER_ADMIN,
      AppRole.ADMIN,
      AppRole.KEPALA,
    ]);

    const { searchParams } = req.nextUrl;
    const parsed = listRencanaPenugasanSchema.safeParse(
      Object.fromEntries(searchParams)
    );
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const satkerIds = await resolveUnitScopeForSession(session);
    const useCase = resolveListRencanaPenugasanUseCase();
    const { data, total } = unwrap(
      await useCase.execute({
        ...parsed.data,
        ...(satkerIds !== null && { satkerIds }),
      })
    );

    return ok(data.map((r) => r.toJSON()), { total });
  });
}

/** POST — Membuat rencana penugasan (ADMIN/SUPER_ADMIN). */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await requireWrite();

    const body = await req.json().catch(() => null);
    const parsed = createRencanaPenugasanSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveCreateRencanaPenugasanUseCase();
    const rencana = unwrap(
      await useCase.execute({
        ...parsed.data,
        createdById: session.user.id,
      })
    );
    return created(rencana.toJSON());
  });
}
