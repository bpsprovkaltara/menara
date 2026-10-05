/**
 * Modul: API: /api/v1/tiket
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 *
 * GET  — daftar tiket. Visibilitas per-role ditangani di use case ListTiket
 *        (PEGAWAI/KEPALA hanya lihat tiket sendiri; ADMIN biasa tidak lihat
 *        kategori SAPA_SDM kecuali terdaftar sebagai pengelola).
 * POST — buat tiket baru. Hanya PEGAWAI dan KEPALA yang boleh membuat tiket.
 */

import { NextRequest } from "next/server";
import { AppRole } from "@/generated/prisma/enums";
import { requireSession, requireRole } from "@/shared/lib/authz";
import {
  resolveListTiketUseCase,
  resolveCreateTiketUseCase,
} from "@/application/composition/tiket";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, created } from "@/interface-adapters/http/api-response";
import {
  listTiketSchema,
  createTiketSchema,
} from "@/shared/validations/tiket.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Daftar/filter tiket (visibilitas otomatis mengikuti role). */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await requireSession();

    const { searchParams } = req.nextUrl;
    const parsed = listTiketSchema.safeParse(Object.fromEntries(searchParams));
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveListTiketUseCase();
    const { data, total } = unwrap(
      await useCase.execute({
        actor: { userId: session.user.id, role: session.user.role },
        ...parsed.data,
      })
    );

    return ok(data.map((t) => t.toJSON()), { total });
  });
}

/** POST — Buat tiket baru. Hanya PEGAWAI dan KEPALA. */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await requireRole([AppRole.PEGAWAI, AppRole.KEPALA]);

    const body = await req.json().catch(() => null);
    const parsed = createTiketSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveCreateTiketUseCase();
    const tiket = unwrap(
      await useCase.execute({
        pembuatId: session.user.id,
        ...parsed.data,
      })
    );

    return created(tiket.toJSON());
  });
}
