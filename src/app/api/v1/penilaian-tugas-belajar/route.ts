/**
 * Modul: API: /api/v1/penilaian-tugas-belajar
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from "next/server";
import { requireRole, requireWrite } from "@/shared/lib/authz";
import {
  resolveListPenilaianTugasBelajarUseCase,
  resolveHitungSkorTugasBelajarUseCase,
} from "@/application/composition/tugas-belajar";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, created } from "@/interface-adapters/http/api-response";
import { AdminRole } from "@/generated/prisma/client";
import {
  listPenilaianTugasBelajarSchema,
  hitungSkorTugasBelajarSchema,
} from "@/shared/validations/penilaian-tugas-belajar.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Daftar/filter resource. */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    const s = await requireRole([AdminRole.SUPER_ADMIN, AdminRole.HR_ADMIN, AdminRole.HR_VIEWER]);
    if (s instanceof NextResponse) return s;

    const parsed = listPenilaianTugasBelajarSchema.safeParse(
      Object.fromEntries(req.nextUrl.searchParams)
    );
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveListPenilaianTugasBelajarUseCase();
    const { data, total } = unwrap(await useCase.execute(parsed.data));

    return ok(data.map((p) => p.toJSON()), { total });
  });
}

/** POST — Hitung & simpan skor kelayakan tugas belajar satu pegawai per periode. */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const s = await requireWrite();
    if (s instanceof NextResponse) return s;

    const body = await req.json().catch(() => null);
    const parsed = hitungSkorTugasBelajarSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveHitungSkorTugasBelajarUseCase();
    const hasil = unwrap(await useCase.execute(parsed.data));

    return created({
      penilaian: hasil.penilaian.toJSON(),
      komponen: hasil.komponen,
      total: hasil.total,
    });
  });
}
