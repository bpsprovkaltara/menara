/**
 * Modul: API: /api/v1/petugas-layanan
 * Tanggung jawab: Daftar dan penetapan petugas layanan per satker. Hanya
 * ADMIN/SUPER_ADMIN (`requireWrite`): daftar ini menentukan hak baca tiket,
 * jadi KEPALA dan PEGAWAI ditolak.
 */

import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { resolveDaftarPetugasLayananUseCase, resolveTetapkanPetugasLayananUseCase } from "@/application/composition/petugas-layanan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { created, ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { tetapkanPetugasLayananSchema } from "@/shared/validations/petugas-layanan.validation";

export async function GET() {
  return withErrorMapping(async () => {
    await requireWrite();
    return ok(unwrap(await resolveDaftarPetugasLayananUseCase().execute()));
  });
}

export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await requireWrite();
    const parsed = tetapkanPetugasLayananSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new ValidationError("Validation failed", parsed.error.issues);

    const baris = unwrap(
      await resolveTetapkanPetugasLayananUseCase().execute({ ...parsed.data, actorId: session.user.id })
    );
    return created(baris);
  });
}
