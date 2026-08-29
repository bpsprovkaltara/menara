/**
 * Modul: API: /api/v1/jabatan
 * Tanggung jawab: Katalog jabatan kanonis — daftar dan pembuatan.
 * GET: requireDashboardRead. POST: requireWrite.
 */

import { NextRequest } from "next/server";
import { requireDashboardRead, requireWrite } from "@/shared/lib/authz";
import {
  resolveBuatJabatanUseCase,
  resolveListKatalogJabatanUseCase,
} from "@/application/composition/jabatan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { created, ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import {
  buatJabatanSchema,
  listKatalogJabatanSchema,
} from "@/shared/validations/jabatan.validation";

export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    await requireDashboardRead();

    const parsed = listKatalogJabatanSchema.safeParse(
      Object.fromEntries(req.nextUrl.searchParams)
    );
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const daftar = unwrap(
      await resolveListKatalogJabatanUseCase().execute(parsed.data)
    );
    return ok(daftar);
  });
}

export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    await requireWrite();

    const body = await req.json().catch(() => null);
    const parsed = buatJabatanSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const hasil = unwrap(await resolveBuatJabatanUseCase().execute(parsed.data));
    return created(hasil);
  });
}
