/**
 * Modul: API: /api/v1/penilaian-mutasi
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from "next/server";
import { requireRole, requireWrite } from "@/shared/lib/authz";
import {
  resolveListPenilaianMutasiUseCase,
  resolveHitungSkorMutasiUseCase,
} from "@/application/composition/mutasi";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, created } from "@/interface-adapters/http/api-response";
import { AdminRole } from "@/generated/prisma/client";
import {
  listPenilaianMutasiSchema,
  hitungSkorMutasiSchema,
} from "@/shared/validations/penilaian-mutasi.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Daftar/filter resource. */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    const s = await requireRole([AdminRole.SUPER_ADMIN, AdminRole.HR_ADMIN, AdminRole.HR_VIEWER]);
    if (s instanceof NextResponse) return s;

    const parsed = listPenilaianMutasiSchema.safeParse(
      Object.fromEntries(req.nextUrl.searchParams)
    );
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveListPenilaianMutasiUseCase();
    const { data, total } = unwrap(await useCase.execute(parsed.data));

    return ok(data.map((p) => p.toJSON()), { total });
  });
}

/** POST — Hitung & simpan skor kelayakan mutasi satu pegawai untuk satu periode. */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const s = await requireWrite();
    if (s instanceof NextResponse) return s;

    const body = await req.json().catch(() => null);
    const parsed = hitungSkorMutasiSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveHitungSkorMutasiUseCase();
    const hasil = unwrap(await useCase.execute(parsed.data));

    return created({
      penilaian: hasil.penilaian.toJSON(),
      komponen: hasil.komponen,
      total: hasil.total,
      masaKerjaBulan: hasil.masaKerjaBulan,
    });
  });
}
