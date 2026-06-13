/**
 * Modul: API: /api/v1/dashboard/kenaikan-pangkat
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { resolveDaftarKenaikanPangkatUseCase } from "@/application/composition/pak";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { tahunQuerySchema } from "@/shared/validations/pak.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Daftar pegawai berpotensi naik pangkat untuk satu tahun. */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const parsed = tahunQuerySchema.safeParse(
      Object.fromEntries(req.nextUrl.searchParams)
    );
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const tahun = parsed.data.tahun ?? new Date().getFullYear();
    const useCase = resolveDaftarKenaikanPangkatUseCase();
    const data = unwrap(await useCase.execute(tahun));

    return ok(data);
  });
}
