/**
 * Modul: API: /api/internal/pegawai
 * Tanggung jawab: Endpoint service-to-service; auth API client + lookup.
 *
 * Auth: `Authorization: Bearer <api-key>` (tabel api_clients) atau
 * header legacy `X-Internal-Api-Key` (deprecated, akan dihapus).
 * Query params:
 *   - nip=xxx          → fetch single pegawai by NIP
 *   - ids=id1,id2,...  → bulk fetch by IDs
 *   - (none)           → returns 400
 *
 * Payload memakai bentuk minimized yang sama dengan Sync API
 * (`buildPegawaiSyncPayload`): alamat, tanggal lahir, agama, role, dan
 * kinaraUserId tidak pernah diekspos di scope `pegawai:read`.
 */

import { NextRequest } from "next/server";
import { prisma } from "@/infrastructure/database/prisma/client";
import { buildPegawaiSyncPayload } from "@/core/services/pegawai-change-log";
import { NotFoundError } from "@/core/errors/domain-error";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { requireApiClient } from "@/infrastructure/auth/api-client.middleware";
import { validateInternalApiKey } from "@/infrastructure/auth/internal-api.middleware";

/** GET — Lookup pegawai untuk konsumen internal (by NIP atau bulk by IDs). */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    if (req.headers.get("Authorization")) {
      await requireApiClient(req, "pegawai:read");
    } else {
      const legacyError = validateInternalApiKey(req);
      if (legacyError) return legacyError;
    }

    const { searchParams } = req.nextUrl;

    const nip = searchParams.get("nip");
    const idsParam = searchParams.get("ids");

    // Pengecualian sadar: read-projection lookup (bukan CRUD domain) —
    // query Prisma langsung dengan include unitKerja, lalu dipetakan ke
    // payload minimized yang sama dengan sync routes.
    if (nip) {
      const row = await prisma.pegawai.findFirst({
        where: { nip, deletedAt: null },
        include: {
          unitKerja: { select: { id: true, code: true, kodeBps: true, name: true } },
        },
      });
      if (!row) {
        throw new NotFoundError(`Pegawai dengan NIP "${nip}" tidak ditemukan`);
      }
      return ok(buildPegawaiSyncPayload(row));
    }

    if (idsParam) {
      const ids = idsParam
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean);

      if (ids.length === 0) {
        throw new ValidationError("Parameter ids kosong");
      }

      const rows = await prisma.pegawai.findMany({
        where: { id: { in: ids }, deletedAt: null },
        include: {
          unitKerja: { select: { id: true, code: true, kodeBps: true, name: true } },
        },
      });
      return ok(rows.map(buildPegawaiSyncPayload), { total: rows.length });
    }

    throw new ValidationError("Berikan query parameter: nip atau ids");
  });
}
