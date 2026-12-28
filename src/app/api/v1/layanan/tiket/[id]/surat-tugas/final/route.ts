/**
 * Modul: API: /api/v1/layanan/tiket/[id]/surat-tugas/final
 * Tanggung jawab: POST mengunggah naskah final yang sudah ditandatangani dan menutup tiket
 * sebagai DIKABULKAN (spec surat tugas §8.5). Hak, status, dan kunci diperiksa use case.
 * `multipart/form-data` dengan tepat satu berkas pada bidang `lampiran`; bidang lain ditolak.
 */

import { NextRequest } from "next/server";
import { requireSession } from "@/shared/lib/authz";
import { resolveUnggahNaskahFinalUseCase } from "@/application/composition/layanan";
import { kirimPesanWaDiLatar } from "@/interface-adapters/http/kirim-pesan-wa";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { created } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { bacaFormPesan } from "@/infrastructure/layanan/form-pesan";

export const runtime = "nodejs";

interface Params {
  params: Promise<{ id: string }>;
}

/** POST — Unggah naskah final. */
export async function POST(req: NextRequest, ctx: Params) {
  return withErrorMapping(async () => {
    const session = await requireSession();
    const { id } = await ctx.params;
    const { bidang, lampiran } = await bacaFormPesan(req);
    if (Object.keys(bidang).length > 0) {
      throw new ValidationError("Hanya bidang lampiran yang diterima.");
    }
    const hasil = unwrap(
      await resolveUnggahNaskahFinalUseCase().execute({ userId: session.user.id, tiketId: id, lampiran }),
    );
    kirimPesanWaDiLatar();
    return created(hasil);
  });
}
