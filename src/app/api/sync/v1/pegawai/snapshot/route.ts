import { NextRequest } from "next/server";
import { prisma } from "@/infrastructure/database/prisma/client";
import { requireApiClient } from "@/infrastructure/auth/api-client.middleware";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { buildPegawaiSyncPayload } from "@/core/services/pegawai-change-log";

const DEFAULT_LIMIT = 500;
const MAX_LIMIT = 1000;

/**
 * GET /api/sync/v1/pegawai/snapshot?page=1&limit=500
 *
 * Full snapshot untuk initial load / recovery. `cursor` diambil SEBELUM
 * membaca data: perubahan yang terjadi selama snapshot akan terkirim ulang
 * lewat endpoint changes (aman karena upsert idempoten).
 */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
  await requireApiClient(req, "pegawai:read");

  const { searchParams } = req.nextUrl;
  const page = Math.max(Number(searchParams.get("page") ?? 1) || 1, 1);
  const rawLimit = Number(searchParams.get("limit") ?? DEFAULT_LIMIT);
  const limit = Number.isInteger(rawLimit)
    ? Math.min(Math.max(rawLimit, 1), MAX_LIMIT)
    : DEFAULT_LIMIT;

  // Pengecualian sadar: read-projection snapshot (full export untuk initial
  // load/recovery), bukan CRUD domain; query Prisma langsung dipertahankan.
  const latestChange = await prisma.pegawaiChangeLog.findFirst({
    orderBy: { id: "desc" },
    select: { id: true },
  });

  const where = { deletedAt: null };
  const [rows, total] = await prisma.$transaction(async (tx) => {
    const rows = await tx.pegawai.findMany({
      where,
      orderBy: { nip: "asc" },
      skip: (page - 1) * limit,
      take: limit,
    });
    const total = await tx.pegawai.count({ where });
    return [rows, total] as const;
  }, { isolationLevel: "RepeatableRead" });

  return ok(rows.map(buildPegawaiSyncPayload), {
    cursor: (latestChange?.id ?? BigInt(0)).toString(),
    page,
    limit,
    total,
    hasMore: page * limit < total,
  });
  });
}
