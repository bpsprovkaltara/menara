/**
 * Modul: API: /api/v1/usulan-kenaikan-pangkat
 * Tanggung jawab: Daftar usulan KP (GET) + buat usulan baru (POST).
 */

import { NextRequest } from "next/server";
import { requireHrRead, requireWrite } from "@/shared/lib/authz";
import {
  resolveListUsulanUseCase,
  resolveBuatUsulanUseCase,
} from "@/application/composition/usulan-kp";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, created } from "@/interface-adapters/http/api-response";
import {
  listUsulanSchema,
  buatUsulanSchema,
} from "@/shared/validations/usulan-kp.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Daftar usulan kenaikan pangkat (filter opsional). */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    await requireHrRead();

    const parsed = listUsulanSchema.safeParse(
      Object.fromEntries(req.nextUrl.searchParams)
    );
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const { data, total } = unwrap(await resolveListUsulanUseCase().execute(parsed.data));
    return ok(data.map((u) => u.toJSON()), { total });
  });
}

/** POST — Buat usulan kenaikan pangkat baru. */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await requireWrite();

    const body = await req.json().catch(() => null);
    const parsed = buatUsulanSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const usulan = unwrap(
      await resolveBuatUsulanUseCase().execute({
        ...parsed.data,
        createdBy: session.user.id,
      })
    );
    return created(usulan.toJSON());
  });
}
