/**
 * Modul: API: /api/v1/skp-tahunan
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { requireWrite } from "@/shared/lib/authz";
import {
  resolveListSkpTahunanUseCase,
  resolveSetSkpTahunanUseCase,
} from "@/application/composition/skp-tahunan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, created } from "@/interface-adapters/http/api-response";
import {
  listSkpTahunanSchema,
  setSkpTahunanSchema,
} from "@/shared/validations/skp-tahunan.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Daftar/filter resource. */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const parsed = listSkpTahunanSchema.safeParse(
      Object.fromEntries(searchParams)
    );
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveListSkpTahunanUseCase();
    const { data, total } = unwrap(await useCase.execute(parsed.data));

    return ok(data.map((s) => s.toJSON()), { total });
  });
}

/** POST — Upsert: menetapkan predikat SKP satu pegawai untuk satu tahun. */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const s = await requireWrite();
    if (s instanceof NextResponse) return s;

    const body = await req.json().catch(() => null);
    const parsed = setSkpTahunanSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveSetSkpTahunanUseCase();
    const skp = unwrap(await useCase.execute(parsed.data));
    return created(skp.toJSON());
  });
}
