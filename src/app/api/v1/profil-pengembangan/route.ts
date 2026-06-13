/**
 * Modul: API: /api/v1/profil-pengembangan
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { requireWrite } from "@/shared/lib/authz";
import {
  resolveGetProfilPengembanganUseCase,
  resolveSetProfilPengembanganUseCase,
} from "@/application/composition/profil-pengembangan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, created } from "@/interface-adapters/http/api-response";
import {
  getProfilPengembanganSchema,
  setProfilPengembanganSchema,
} from "@/shared/validations/profil-pengembangan.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Detail profil pengembangan satu pegawai. */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const parsed = getProfilPengembanganSchema.safeParse(
      Object.fromEntries(req.nextUrl.searchParams)
    );
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveGetProfilPengembanganUseCase();
    const profil = unwrap(await useCase.execute(parsed.data.pegawaiId));

    return ok(profil ? profil.toJSON() : null);
  });
}

/** POST — Upsert profil pengembangan satu pegawai. */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const s = await requireWrite();
    if (s instanceof NextResponse) return s;

    const body = await req.json().catch(() => null);
    const parsed = setProfilPengembanganSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveSetProfilPengembanganUseCase();
    const profil = unwrap(await useCase.execute(parsed.data));
    return created(profil.toJSON());
  });
}
