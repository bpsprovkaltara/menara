/**
 * Modul: API: /api/v1/kebutuhan-pegawai
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from "next/server";
import { requireRole, requireWrite } from "@/shared/lib/authz";
import {
  resolveListKebutuhanPegawaiUseCase,
  resolveSetKebutuhanTahunanUseCase,
} from "@/application/composition/kebutuhan-pegawai";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, created } from "@/interface-adapters/http/api-response";
import { AdminRole } from "@/generated/prisma/client";
import {
  listKebutuhanPegawaiSchema,
  setKebutuhanPegawaiSchema,
} from "@/shared/validations/kebutuhan-pegawai.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Daftar/filter resource. */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    const s = await requireRole([AdminRole.SUPER_ADMIN, AdminRole.HR_ADMIN, AdminRole.HR_VIEWER]);
    if (s instanceof NextResponse) return s;

    const { searchParams } = req.nextUrl;
    const parsed = listKebutuhanPegawaiSchema.safeParse(
      Object.fromEntries(searchParams)
    );
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveListKebutuhanPegawaiUseCase();
    const { data, total } = unwrap(await useCase.execute(parsed.data));

    return ok(data.map((k) => k.toJSON()), { total });
  });
}

/**
 * POST — Upsert: menetapkan Kebutuhan/Existing satu jabatan untuk satu tahun.
 * Memanggil ulang dengan `(formasiJabatanId, tahun)` yang sama menimpa angkanya.
 */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const s = await requireWrite();
    if (s instanceof NextResponse) return s;

    const body = await req.json().catch(() => null);
    const parsed = setKebutuhanPegawaiSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveSetKebutuhanTahunanUseCase();
    const kebutuhan = unwrap(await useCase.execute(parsed.data));
    return created(kebutuhan.toJSON());
  });
}
