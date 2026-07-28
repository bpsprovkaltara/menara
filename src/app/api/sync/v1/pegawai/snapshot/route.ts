import { NextRequest } from "next/server";
import { prisma } from "@/infrastructure/database/prisma/client";
import { requireApiClient } from "@/infrastructure/auth/api-client.middleware";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import {
  buildPegawaiSyncPayload,
  parseSyncCursor,
} from "@/core/services/pegawai-change-log";
import { ValidationError } from "@/application/errors/ValidationError";

const DEFAULT_LIMIT = 500;
const MAX_LIMIT = 1000;

/**
 * GET /api/sync/v1/pegawai/snapshot?afterId=&snapshotCursor=&limit=500
 *
 * Full snapshot untuk initial load / recovery. `cursor` diambil SEBELUM
 * membaca data: perubahan yang terjadi selama snapshot akan terkirim ulang
 * lewat endpoint changes (aman karena upsert idempoten).
 */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
  await requireApiClient(req, "pegawai:read");

  const { searchParams } = req.nextUrl;
  const keysetMode =
    searchParams.has("afterId") || searchParams.has("snapshotCursor");
  const afterId = searchParams.get("afterId") || undefined;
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
  const highWaterMark = latestChange?.id ?? BigInt(0);
  const requestedSnapshotCursor = searchParams.get("snapshotCursor");
  const snapshotCursor =
    requestedSnapshotCursor === null
      ? highWaterMark
      : parseSyncCursor(requestedSnapshotCursor, "snapshotCursor");
  if (snapshotCursor > highWaterMark) {
    throw new ValidationError(
      "snapshotCursor berada di depan high-water mark",
      { highWaterMark: highWaterMark.toString() },
    );
  }

  const where = {
    deletedAt: null,
    ...(keysetMode && afterId ? { id: { gt: afterId } } : {}),
  };
  const [rows, total] = await prisma.$transaction(async (tx) => {
    const rows = await tx.pegawai.findMany({
      where,
      orderBy: keysetMode ? { id: "asc" } : { nip: "asc" },
      ...(keysetMode ? {} : { skip: (page - 1) * limit }),
      take: keysetMode ? limit + 1 : limit,
      include: {
        unitKerja: {
          select: { id: true, code: true, kodeBps: true, name: true },
        },
      },
    });
    const total = await tx.pegawai.count({ where: { deletedAt: null } });
    return [rows, total] as const;
  }, { isolationLevel: "RepeatableRead" });

  const hasMore = keysetMode ? rows.length > limit : page * limit < total;
  const pageRows = keysetMode && hasMore ? rows.slice(0, limit) : rows;
  const nextAfterId = keysetMode && pageRows.length > 0
    ? pageRows[pageRows.length - 1].id
    : null;

  return ok(pageRows.map(buildPegawaiSyncPayload), {
    cursor: snapshotCursor.toString(),
    snapshotCursor: snapshotCursor.toString(),
    nextAfterId,
    page,
    limit,
    total,
    hasMore,
  });
  });
}
