/**
 * GET /api/v1/audit
 * Dua mode, guard berbeda:
 *  - Lookup satu entitas (`entity` + `entityId` ada) → requireHrRead.
 *    Dipakai riwayat per-entitas; jangan diperketat agar konsumen HR tetap jalan.
 *  - Mode list (tanpa `entityId`) → requireRole([SUPER_ADMIN]) saja.
 *    Filter opsional: entity, actorId, action, from, to (ISO). Paginasi.
 * Route V2.
 */

import { NextRequest } from "next/server";
import { requireHrRead, requireRole } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { prisma } from "@/infrastructure/database/prisma/client";

const VALID_ACTIONS = ["CREATE", "UPDATE", "DELETE", "STATUS"];

export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    const { searchParams } = new URL(req.url);
    const entity = searchParams.get("entity");
    const entityId = searchParams.get("entityId");

    // Mode lookup satu entitas — riwayat perubahan; guard HR-read seperti semula.
    if (entityId) {
      await requireHrRead();
      if (!entity) {
        throw new ValidationError("Parameter entity wajib diisi.", []);
      }
      const rows = await prisma.auditLog.findMany({
        where: { entity, entityId },
        orderBy: { occurredAt: "desc" },
        take: 50,
      });
      return ok(rows);
    }

    // Mode list menyeluruh — hanya SUPER_ADMIN.
    await requireRole([AppRole.SUPER_ADMIN]);

    const actorId = searchParams.get("actorId");
    const action = searchParams.get("action");
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit")) || 25));

    if (action && !VALID_ACTIONS.includes(action)) {
      throw new ValidationError("Parameter action tidak valid.", []);
    }

    const where: Prisma.AuditLogWhereInput = {};
    if (entity) where.entity = entity;
    if (actorId) where.actorId = actorId;
    if (action) where.action = action as Prisma.AuditLogWhereInput["action"];
    if (from || to) {
      where.occurredAt = {};
      if (from) (where.occurredAt as Prisma.DateTimeFilter).gte = new Date(from);
      if (to) (where.occurredAt as Prisma.DateTimeFilter).lte = new Date(to);
    }

    const [rows, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { occurredAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.auditLog.count({ where }),
    ]);

    return ok(rows, { page, limit, total });
  });
}
