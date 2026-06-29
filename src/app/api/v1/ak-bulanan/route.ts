/**
 * Modul: API: /api/v1/ak-bulanan
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest } from "next/server";
import { requireSession, requireWrite } from "@/shared/lib/authz";
import {
  resolveListAkBulananUseCase,
  resolveUpsertAkBulananUseCase,
} from "@/application/composition/ak-bulanan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, created } from "@/interface-adapters/http/api-response";
import {
  listAkBulananSchema,
  upsertAkBulananSchema,
} from "@/shared/validations/ak-bulanan.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Daftar/filter capaian AK bulanan. */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    await requireSession();

    const { searchParams } = req.nextUrl;
    const parsed = listAkBulananSchema.safeParse(
      Object.fromEntries(searchParams)
    );
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveListAkBulananUseCase();
    const { data, total } = unwrap(await useCase.execute(parsed.data));

    return ok(data.map((a) => a.toJSON()), { total });
  });
}

/** POST — Upsert: menetapkan capaian AK satu pegawai untuk satu bulan. */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await requireWrite();

    const body = await req.json().catch(() => null);
    const parsed = upsertAkBulananSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveUpsertAkBulananUseCase();
    const row = unwrap(
      await useCase.execute({ ...parsed.data, createdBy: session.user.id })
    );
    return created(row.toJSON());
  });
}
