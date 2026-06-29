/**
 * Modul: API: /api/v1/skenario-proyeksi
 * Tanggung jawab: Simpan skenario proyeksi (POST) dan daftar per pegawai (GET).
 */

import { NextRequest } from "next/server";
import { requireSession, requireWrite } from "@/shared/lib/authz";
import {
  resolveSaveSkenarioProyeksiUseCase,
  resolveListSkenarioProyeksiUseCase,
} from "@/application/composition/skenario-proyeksi";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok, created } from "@/interface-adapters/http/api-response";
import {
  saveSkenarioSchema,
  listSkenarioSchema,
} from "@/shared/validations/skenario-proyeksi.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Daftar skenario proyeksi satu pegawai. */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    await requireSession();

    const parsed = listSkenarioSchema.safeParse(
      Object.fromEntries(req.nextUrl.searchParams)
    );
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const list = unwrap(
      await resolveListSkenarioProyeksiUseCase().execute(parsed.data.pegawaiId)
    );
    return ok(list.map((s) => s.toJSON()));
  });
}

/** POST — Simpan skenario proyeksi (create atau update). */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await requireWrite();

    const body = await req.json().catch(() => null);
    const parsed = saveSkenarioSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const saved = unwrap(
      await resolveSaveSkenarioProyeksiUseCase().execute({
        ...parsed.data,
        createdBy: session.user.id,
      })
    );
    return created(saved.toJSON());
  });
}
