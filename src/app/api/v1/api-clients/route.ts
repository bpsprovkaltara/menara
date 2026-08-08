/**
 * Modul: API: /api/v1/api-clients
 * Tanggung jawab: Penerbitan dan pendaftaran API key aplikasi klien (SUPER_ADMIN).
 */

import { NextRequest } from "next/server";

import {
  resolveCreateApiClientUseCase,
  resolveListApiClientsUseCase,
} from "@/application/composition/api-client";
import { ValidationError } from "@/application/errors/ValidationError";
import { AppRole } from "@/generated/prisma/client";
import { created, ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { requireRole } from "@/shared/lib/authz";
import { createApiClientSchema } from "@/shared/validations/api-client.validation";

/** GET — Daftar client. Hash tidak pernah ikut; `toJSON()` sudah membuangnya. */
export async function GET() {
  return withErrorMapping(async () => {
    await requireRole([AppRole.SUPER_ADMIN]);
    return ok(unwrap(await resolveListApiClientsUseCase().execute()));
  });
}

/** POST — Terbitkan client baru. Key plaintext hanya ada di respons ini. */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await requireRole([AppRole.SUPER_ADMIN]);

    const body = await req.json().catch(() => null);
    const parsed = createApiClientSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const issued = unwrap(
      await resolveCreateApiClientUseCase().execute({
        name: parsed.data.name,
        description: parsed.data.description ?? null,
        scopes: parsed.data.scopes,
        expiresAt: parsed.data.expiresAt ?? null,
        createdById: session.user.id,
      }),
    );

    return created(issued);
  });
}
