/**
 * Modul: API: /api/v1/petugas-layanan/[id]
 * Tanggung jawab: Mengakhiri penetapan petugas layanan (mengisi tanggal
 * selesai; barisnya tetap tersimpan). Hanya ADMIN/SUPER_ADMIN.
 */

import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { resolveAkhiriPetugasLayananUseCase } from "@/application/composition/petugas-layanan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { akhiriPetugasLayananSchema } from "@/shared/validations/petugas-layanan.validation";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await requireWrite();
    const { id } = await params;
    const parsed = akhiriPetugasLayananSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new ValidationError("Validation failed", parsed.error.issues);

    const baris = unwrap(
      await resolveAkhiriPetugasLayananUseCase().execute({
        id,
        tanggalSelesai: parsed.data.tanggalSelesai,
        actorId: session.user.id,
      })
    );
    return ok(baris);
  });
}
