/**
 * Modul: API: /api/v1/tiket/[id]/balas
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 *
 * POST — tambah balasan ke thread tiket. Memakai GetTiket lebih dulu untuk
 *        menegakkan hak akses yang sama seperti melihat detail tiket
 *        (termasuk pembatasan SAPA_SDM), sebelum pesan disimpan.
 */

import { NextRequest } from "next/server";
import { requireSession } from "@/shared/lib/authz";
import {
  resolveGetTiketUseCase,
  resolveReplyTiketUseCase,
} from "@/application/composition/tiket";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { created } from "@/interface-adapters/http/api-response";
import { replyTiketSchema } from "@/shared/validations/tiket.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await requireSession();
    const { id } = await params;

    const body = await req.json().catch(() => null);
    const parsed = replyTiketSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    // Menegakkan hak akses yang sama seperti GET detail (termasuk SAPA_SDM).
    unwrap(
      await resolveGetTiketUseCase().execute({
        id,
        actor: { userId: session.user.id, role: session.user.role },
      })
    );

    const useCase = resolveReplyTiketUseCase();
    const pesan = unwrap(
      await useCase.execute({
        tiketId: id,
        actorId: session.user.id,
        actorRole: session.user.role,
        isi: parsed.data.isi,
      })
    );

    return created(pesan.toJSON());
  });
}
