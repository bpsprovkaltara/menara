/**
 * Modul: API: /api/v1/rekomendasi
 * Tanggung jawab: GET daftar rekomendasi KEPALA (berscope); POST upsert rekomendasi.
 */

import { NextRequest } from "next/server";
import { requireRole, resolveUnitScopeForSession } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/enums";
import {
  resolveListRekomendasiKepalaUseCase,
  resolveUpsertRekomendasiKepalaUseCase,
} from "@/application/composition/rekomendasi";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, created } from "@/interface-adapters/http/api-response";
import {
  listRekomendasiKepalaSchema,
  upsertRekomendasiKepalaSchema,
} from "@/shared/validations/rekomendasi.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Daftar rekomendasi, berscope ke unit KEPALA (SUPER_ADMIN/ADMIN tanpa batas). */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await requireRole([
      AppRole.SUPER_ADMIN,
      AppRole.ADMIN,
      AppRole.KEPALA,
    ]);

    const { searchParams } = req.nextUrl;
    const parsed = listRekomendasiKepalaSchema.safeParse(
      Object.fromEntries(searchParams)
    );
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const unitKerjaIds = await resolveUnitScopeForSession(session);
    const useCase = resolveListRekomendasiKepalaUseCase();
    const data = unwrap(
      await useCase.execute({
        ...parsed.data,
        ...(unitKerjaIds !== null && { unitKerjaIds }),
      })
    );

    return ok(
      data.map((r) => ({
        pegawaiId: r.pegawaiId,
        status: r.status,
        pemberi: r.pemberi.map((p) => p.toJSON()),
      }))
    );
  });
}

/** POST — Upsert rekomendasi (KEPALA atau SUPER_ADMIN). Scope-checked di use case. */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await requireRole([AppRole.SUPER_ADMIN, AppRole.KEPALA]);
    if (!session.user.pegawaiId) {
      throw new ValidationError("Akun ini tidak tertaut ke data pegawai.");
    }

    const body = await req.json().catch(() => null);
    const parsed = upsertRekomendasiKepalaSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const allowedUnitIds = await resolveUnitScopeForSession(session);
    const useCase = resolveUpsertRekomendasiKepalaUseCase();
    const rekomendasi = unwrap(
      await useCase.execute({
        ...parsed.data,
        pengusulId: session.user.pegawaiId,
        actorId: session.user.id,
        allowedUnitIds,
      })
    );

    return created(rekomendasi.toJSON());
  });
}
