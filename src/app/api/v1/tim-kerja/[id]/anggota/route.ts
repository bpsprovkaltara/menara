/**
 * Modul: API: /api/v1/tim-kerja/[id]/anggota
 * Tanggung jawab: Tambah anggota tim per satker + jabatan penugasan.
 * requireWrite. Tanpa peran/jenis (spec §6.1).
 */

import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { resolveTambahkanAnggotaTimUseCase } from "@/application/composition/tim-kerja";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { created } from "@/interface-adapters/http/api-response";
import { tambahAnggotaSchema } from "@/shared/validations/tim-kerja.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

interface Params {
  params: Promise<{ id: string }>;
}

/** POST — Tambah anggota (satker + jabatan penugasan; tidak menutup keanggotaan tim lain). */
export async function POST(req: NextRequest, ctx: Params) {
  return withErrorMapping(async () => {
    const session = await requireWrite();
    const { id: timKerjaId } = await ctx.params;

    const body = await req.json().catch(() => null);
    const parsed = tambahAnggotaSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveTambahkanAnggotaTimUseCase();
    const keanggotaan = unwrap(
      await useCase.execute({
        timKerjaId,
        pegawaiId: parsed.data.pegawaiId,
        unitKerjaId: parsed.data.unitKerjaId,
        jabatanPenugasanId: parsed.data.jabatanPenugasanId,
        tanggalEfektif: parsed.data.tanggalEfektif,
        keterangan: parsed.data.keterangan,
        actorId: session.user.id,
      }),
    );

    return created(keanggotaan.toJSON());
  });
}
