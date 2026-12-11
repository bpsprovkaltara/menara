/**
 * Modul: API: /api/v1/layanan/tiket/[id]/surat-tugas/docx
 * Tanggung jawab: GET mengunduh DOCX surat tugas (spec surat tugas §8.4). Hanya petugas penjawab;
 * pihak lain, pemilik termasuk, mendapat 404 seragam. Dibuat saat diminta, tidak disimpan.
 */

import { NextRequest } from "next/server";
import { requireSession } from "@/shared/lib/authz";
import { resolveUnduhNaskahSuratTugasUseCase } from "@/application/composition/layanan";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { binary } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";

export const runtime = "nodejs";

interface Params {
  params: Promise<{ id: string }>;
}

/** GET — Unduh DOCX. */
export async function GET(_req: NextRequest, ctx: Params) {
  return withErrorMapping(async () => {
    const session = await requireSession();
    const { id } = await ctx.params;
    const naskah = unwrap(
      await resolveUnduhNaskahSuratTugasUseCase().execute({ userId: session.user.id, tiketId: id }),
    );
    return binary(naskah.isi, naskah);
  });
}
