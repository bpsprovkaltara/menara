/**
 * Modul: API: /api/v1/dashboard/rekap-abk
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/shared/lib/authz";
import {
  resolveRekapSelisihUseCase,
  resolveValidasiExistingUseCase,
} from "@/application/composition/abk";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { rekapAbkSchema } from "@/shared/validations/kebutuhan-pegawai.validation";
import { AdminRole } from "@/generated/prisma/client";

/** GET — Rekap selisih ABK + validasi existing untuk satu tahun. */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    const s = await requireRole([AdminRole.SUPER_ADMIN, AdminRole.HR_ADMIN, AdminRole.HR_VIEWER]);
    if (s instanceof NextResponse) return s;

    const { searchParams } = req.nextUrl;
    const parsed = rekapAbkSchema.safeParse(Object.fromEntries(searchParams));
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const [rekap, validasi] = await Promise.all([
      resolveRekapSelisihUseCase().execute(parsed.data).then(unwrap),
      resolveValidasiExistingUseCase().execute(parsed.data.tahun).then(unwrap),
    ]);

    return ok({ rekap, validasi });
  });
}
