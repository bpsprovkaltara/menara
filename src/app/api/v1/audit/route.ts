/**
 * GET /api/v1/audit?entity=&entityId=
 * Mengembalikan riwayat perubahan untuk satu entitas. Route V2.
 */

import { NextRequest } from "next/server";
import { requireSession } from "@/shared/lib/authz";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { prisma } from "@/infrastructure/database/prisma/client";

export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    await requireSession();

    const { searchParams } = new URL(req.url);
    const entity = searchParams.get("entity");
    const entityId = searchParams.get("entityId");

    if (!entity || !entityId) {
      throw new ValidationError("Parameter entity dan entityId wajib diisi.", []);
    }

    const rows = await prisma.auditLog.findMany({
      where: { entity, entityId },
      orderBy: { occurredAt: "desc" },
      take: 50,
    });

    return ok(rows);
  });
}
