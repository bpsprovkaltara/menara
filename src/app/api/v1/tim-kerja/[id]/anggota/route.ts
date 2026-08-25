/**
 * Modul: API: /api/v1/tim-kerja/[id]/anggota
 * Tanggung jawab: Tambah anggota tim. requireWrite. `jenis: PRIMARY` = aksi
 * pindah tim utama (spec §9 catatan) — use case menutup baris PRIMARY lama di
 * transaksi yang sama.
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

/** POST — Tambah anggota (PRIMARY = pindah tim utama; SECONDARY = penugasan tambahan). */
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
        peran: parsed.data.peran,
        jenis: parsed.data.jenis,
        tanggalEfektif: parsed.data.tanggalEfektif,
        keterangan: parsed.data.keterangan,
        actorId: session.user.id,
      }),
    );

    return created(keanggotaan.toJSON());
  });
}
