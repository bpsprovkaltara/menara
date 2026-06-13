/**
 * Modul: API: /api/v1/dokumen-kepegawaian
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { requireWrite } from "@/shared/lib/authz";
import {
  resolveListDokumenKepegawaianUseCase,
  resolveCreateDokumenKepegawaianUseCase,
} from "@/application/composition/dokumen-kepegawaian";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, created } from "@/interface-adapters/http/api-response";
import {
  listDokumenKepegawaianSchema,
  createDokumenKepegawaianSchema,
} from "@/shared/validations/dokumen-kepegawaian.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Daftar/filter resource. */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const parsed = listDokumenKepegawaianSchema.safeParse(Object.fromEntries(searchParams));
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveListDokumenKepegawaianUseCase();
    const { data, total } = unwrap(await useCase.execute(parsed.data));

    return ok(data.map((d) => d.toJSON()), { total });
  });
}

/** POST — Membuat resource. */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const s = await requireWrite();
    if (s instanceof NextResponse) return s;

    const body = await req.json().catch(() => null);
    const parsed = createDokumenKepegawaianSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveCreateDokumenKepegawaianUseCase();
    const dokumen = unwrap(await useCase.execute({
      ...parsed.data,
      uploadedById: parsed.data.uploadedById ?? s.user.id,
    }));

    return created(dokumen.toJSON());
  });
}
