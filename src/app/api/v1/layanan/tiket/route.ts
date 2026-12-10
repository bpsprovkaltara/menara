/**
 * Modul: API: /api/v1/layanan/tiket
 * Tanggung jawab: POST membuat tiket konsultasi. Hanya `session.user.id` yang
 * diteruskan; peran dibaca ulang dari DB oleh use case (spec §10.1).
 * R4: `multipart/form-data` dengan bidang `lampiran` berulang (spec lampiran §5).
 */

import { NextRequest } from "next/server";
import { requireSession } from "@/shared/lib/authz";
import { resolveBuatTiketUseCase } from "@/application/composition/layanan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { created } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { bacaFormPesan, bidangBoolean } from "@/infrastructure/layanan/form-pesan";
import { buatTiketSchema } from "@/shared/validations/layanan.validation";

export const runtime = "nodejs";

/** Bidang `suratTugas` adalah JSON di dalam multipart; yang rusak dibiarkan agar Zod menolak. */
function bacaJson(teks: string): unknown {
  try {
    return JSON.parse(teks);
  } catch {
    return teks;
  }
}

/** POST — Buat tiket konsultasi atau permintaan. */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await requireSession();
    const { bidang, lampiran } = await bacaFormPesan(req);
    const parsed = buatTiketSchema.safeParse({
      ...bidang,
      ...(bidang.suratTugas !== undefined && { suratTugas: bacaJson(bidang.suratTugas) }),
      kirimKeProvinsi: bidangBoolean(bidang.kirimKeProvinsi),
    });
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }
    const hasil = unwrap(
      await resolveBuatTiketUseCase().execute({
        userId: session.user.id,
        ...parsed.data,
        lampiran,
      }),
    );
    return created(hasil);
  });
}
