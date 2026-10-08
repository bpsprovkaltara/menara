/**
 * Modul: API: /api/v1/tim-kerja
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case + scope
 * KEPALA. GET: requireScoped(DASHBOARD_ROLES); POST: requireWrite.
 */

import { NextRequest } from "next/server";
import {
  requireScoped,
  requireWrite,
} from "@/shared/lib/authz";
import { DASHBOARD_ROLES } from "@/shared/lib/roles";
import {
  resolveListTimKerjaUseCase,
  resolveCreateTimKerjaUseCase,
} from "@/application/composition/tim-kerja";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, created } from "@/interface-adapters/http/api-response";
import { listTimKerjaQuerySchema, createTimKerjaSchema } from "@/shared/validations/tim-kerja.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Daftar tim kerja (scoped KEPALA). */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    // scope: null = tanpa batas (SUPER_ADMIN/ADMIN); [] = scope KEPALA kosong sah;
    // [...] = batasi ke subtree itu. Repo mengembalikan rows kosong untuk [].
    const { scope: unitKerjaIds } = await requireScoped(DASHBOARD_ROLES);

    const parsed = listTimKerjaQuerySchema.safeParse(
      Object.fromEntries(req.nextUrl.searchParams),
    );
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveListTimKerjaUseCase();
    const { rows, total } = unwrap(
      await useCase.execute({
        ...parsed.data,
        unitKerjaIds: unitKerjaIds ?? undefined,
        take: parsed.data.limit,
      }),
    );

    return ok(
      rows.map((item) => ({ ...item.tim.toJSON(), ringkasan: item.ringkasan })),
      { total },
    );
  });
}

/** POST — Membuat tim kerja. */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    await requireWrite();

    const body = await req.json().catch(() => null);
    if (
      body &&
      typeof body === "object" &&
      "fungsiTimId" in body &&
      (body as { fungsiTimId?: unknown }).fungsiTimId === ""
    ) {
      (body as { fungsiTimId: null }).fungsiTimId = null;
    }
    const parsed = createTimKerjaSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveCreateTimKerjaUseCase();
    const tim = unwrap(await useCase.execute(parsed.data));

    return created(tim.toJSON());
  });
}
