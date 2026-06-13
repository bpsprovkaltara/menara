/**
 * Modul: API: /api/internal/pegawai
 * Tanggung jawab: Endpoint service-to-service; auth API client + use case.
 *
 * Auth: `Authorization: Bearer <api-key>` (tabel api_clients) atau
 * header legacy `X-Internal-Api-Key` (deprecated, akan dihapus).
 * Query params:
 *   - nip=xxx          → fetch single pegawai by NIP
 *   - ids=id1,id2,...  → bulk fetch by IDs
 *   - (none)           → returns 400
 */

import { NextRequest } from "next/server";
import {
  resolveGetPegawaiUseCase,
  resolveListPegawaiUseCase,
} from "@/application/composition/pegawai";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import {
  isApiClientError,
  requireApiClient,
} from "@/infrastructure/auth/api-client.middleware";
import { validateInternalApiKey } from "@/infrastructure/auth/internal-api.middleware";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Lookup pegawai untuk konsumen internal (by NIP atau bulk by IDs). */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    if (req.headers.get("Authorization")) {
      const client = await requireApiClient(req, "pegawai:read");
      if (isApiClientError(client)) return client;
    } else {
      const legacyError = validateInternalApiKey(req);
      if (legacyError) return legacyError;
    }

    const { searchParams } = req.nextUrl;

    const nip = searchParams.get("nip");
    const idsParam = searchParams.get("ids");

    if (nip) {
      const useCase = resolveGetPegawaiUseCase();
      const pegawai = unwrap(await useCase.executeByNip(nip));
      return ok(pegawai.toJSON());
    }

    if (idsParam) {
      const ids = idsParam
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean);

      if (ids.length === 0) {
        throw new ValidationError("Parameter ids kosong");
      }

      const useCase = resolveListPegawaiUseCase();
      const data = unwrap(await useCase.executeByIds(ids));
      return ok(data.map((p) => p.toJSON()), { total: data.length });
    }

    throw new ValidationError("Berikan query parameter: nip atau ids");
  });
}
