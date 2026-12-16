/**
 * Modul: API: /api/v1/layanan/tiket/[id]/lampiran/[lampiranId]
 * Tanggung jawab: GET mengunduh satu lampiran. Pembaca berkas = pembaca tiket;
 * tidak berhak dan tidak ada sama-sama 404 seragam (spec lampiran §5).
 */

import { NextRequest } from "next/server";
import { requireSession } from "@/shared/lib/authz";
import { resolveAmbilLampiranUseCase } from "@/application/composition/layanan";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { binary } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { MIME_BOLEH_INLINE, type MimeLampiran } from "@/shared/utils/lampiran";

export const runtime = "nodejs";

interface Params {
  params: Promise<{ id: string; lampiranId: string }>;
}

/** GET — Unduh lampiran. */
export async function GET(req: NextRequest, ctx: Params) {
  return withErrorMapping(async () => {
    const session = await requireSession();
    const { id, lampiranId } = await ctx.params;
    const lampiran = unwrap(
      await resolveAmbilLampiranUseCase().execute({
        userId: session.user.id,
        tiketId: id,
        lampiranId,
      }),
    );
    // `?disposisi=inline` hanya berlaku untuk PDF/JPEG/PNG; selain itu (termasuk
    // nilai tak dikenal) tetap unduhan, tanpa galat baru yang membocorkan apa pun.
    const inline =
      req.nextUrl.searchParams.get("disposisi") === "inline" &&
      MIME_BOLEH_INLINE.includes(lampiran.mimeType as MimeLampiran);
    return binary(lampiran.isi, { ...lampiran, disposisi: inline ? "inline" : "attachment" });
  });
}
