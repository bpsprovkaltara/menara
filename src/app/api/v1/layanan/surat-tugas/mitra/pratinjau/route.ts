/**
 * Modul: API: /api/v1/layanan/surat-tugas/mitra/pratinjau
 * Tanggung jawab: POST membaca ekspor sistem mitra dan mengembalikan mitra yang
 * diterima (nama, posisi, SOBAT ID). Tidak menyimpan dan tidak mencatat isi
 * berkas atau namanya (spec surat tugas §7).
 */

import { NextRequest } from "next/server";
import { requireSession } from "@/shared/lib/authz";
import { resolvePratinjauMitraSuratTugasUseCase } from "@/application/composition/layanan";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { readImportFile } from "@/app/api/v1/import/_shared";

export const runtime = "nodejs";

/** POST — Pratinjau impor mitra (multipart, satu bidang `file`). */
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await requireSession();
    const { buffer } = await readImportFile(req);
    const hasil = unwrap(
      await resolvePratinjauMitraSuratTugasUseCase().execute({
        userId: session.user.id,
        buffer,
      }),
    );
    return ok(hasil);
  });
}
