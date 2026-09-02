/**
 * Modul: API: /api/v1/tim-kerja
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case + scope
 * KEPALA. GET: requireDashboardRead + scope; POST: requireWrite.
 */

import { NextRequest } from "next/server";
import {
  requireDashboardRead,
  requireWrite,
  resolveUnitScopeForSession,
} from "@/shared/lib/authz";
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
    const session = await requireDashboardRead();

    const parsed = listTimKerjaQuerySchema.safeParse(
      Object.fromEntries(req.nextUrl.searchParams),
    );
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    // null = tanpa batas (SUPER_ADMIN/ADMIN); [] = scope KEPALA kosong sah;
    // [...] = batasi ke subtree itu. Repo mengembalikan rows kosong untuk [].
    const unitKerjaIds = await resolveUnitScopeForSession(session);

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
