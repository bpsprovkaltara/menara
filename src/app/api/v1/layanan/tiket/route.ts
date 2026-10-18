/**
 * Modul: API: /api/v1/layanan/tiket
 * Tanggung jawab: POST membuat tiket konsultasi. Hanya `session.user.id` yang
 * diteruskan; peran dibaca ulang dari DB oleh use case (spec §10.1).
 */

import { NextRequest } from "next/server";
import { requireSession } from "@/shared/lib/authz";
import { resolveBuatTiketUseCase } from "@/application/composition/layanan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { created } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { buatTiketSchema } from "@/shared/validations/layanan.validation";

/** POST — Buat tiket konsultasi. */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await requireSession();
    const parsed = buatTiketSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }
    const hasil = unwrap(
      await resolveBuatTiketUseCase().execute({
        userId: session.user.id,
        ...parsed.data,
      }),
    );
    return created(hasil);
  });
}
