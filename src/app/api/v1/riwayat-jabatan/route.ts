/**
 * Modul: API: /api/v1/riwayat-jabatan
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { requireWrite } from "@/shared/lib/authz";
import {
  resolveListRiwayatJabatanUseCase,
  resolveCreateRiwayatJabatanUseCase,
} from "@/application/composition/riwayat-jabatan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, created } from "@/interface-adapters/http/api-response";
import {
  listRiwayatJabatanSchema,
  createRiwayatJabatanSchema,
} from "@/shared/validations/riwayat-jabatan.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Daftar/filter resource. */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const parsed = listRiwayatJabatanSchema.safeParse(Object.fromEntries(searchParams));
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveListRiwayatJabatanUseCase();
    const { data, total } = unwrap(await useCase.execute(parsed.data));

    return ok(data.map((r) => r.toJSON()), { total });
  });
}

/** POST — Membuat resource. */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const s = await requireWrite();
    if (s instanceof NextResponse) return s;

    const body = await req.json().catch(() => null);
    const parsed = createRiwayatJabatanSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveCreateRiwayatJabatanUseCase();
    const riwayat = unwrap(await useCase.execute(parsed.data));
    return created(riwayat.toJSON());
  });
}
