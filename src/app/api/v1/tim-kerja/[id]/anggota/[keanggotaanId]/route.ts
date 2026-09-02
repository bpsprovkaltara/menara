/**
 * Modul: API: /api/v1/tim-kerja/[id]/anggota/[keanggotaanId]
 * Tanggung jawab: Ubah jabatan penugasan (PATCH) dan keluarkan anggota
 * (DELETE, dgn body). requireWrite. Keluarkan: tglSelesai = tanggalEfektif
 * (bukan -1 hari, spec §5.3).
 */

import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import {
  resolveUbahJabatanPenugasanAnggotaUseCase,
  resolveKeluarkanPegawaiDariTimUseCase,
} from "@/application/composition/tim-kerja";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import {
  ubahJabatanPenugasanAnggotaSchema,
  keluarkanAnggotaSchema,
} from "@/shared/validations/tim-kerja.validation";
import { unwrap } from "@/interface-adapters/http/unwrap";

interface Params {
  params: Promise<{ id: string; keanggotaanId: string }>;
}

/** PATCH — Ubah jabatan penugasan (tutup lama di tglEfektif-1, buka baru). */
export async function PATCH(req: NextRequest, ctx: Params) {
  return withErrorMapping(async () => {
    const session = await requireWrite();
    const { id: timKerjaId, keanggotaanId } = await ctx.params;

    const body = await req.json().catch(() => null);
    const parsed = ubahJabatanPenugasanAnggotaSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveUbahJabatanPenugasanAnggotaUseCase();
    const keanggotaan = unwrap(
      await useCase.execute({
        keanggotaanId,
        timKerjaId,
        jabatanPenugasanId: parsed.data.jabatanPenugasanId,
        tanggalEfektif: parsed.data.tanggalEfektif,
        actorId: session.user.id,
      }),
    );

    return ok(keanggotaan.toJSON());
  });
}

/** DELETE — Keluarkan anggota dari tim (tglSelesai = tanggalEfektif). */
export async function DELETE(req: NextRequest, ctx: Params) {
  return withErrorMapping(async () => {
    const session = await requireWrite();
    const { id: timKerjaId, keanggotaanId } = await ctx.params;

    const body = await req.json().catch(() => null);
    const parsed = keluarkanAnggotaSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const useCase = resolveKeluarkanPegawaiDariTimUseCase();
    unwrap(
      await useCase.execute({
        keanggotaanId,
        timKerjaId,
        tanggalEfektif: parsed.data.tanggalEfektif,
        keterangan: parsed.data.keterangan,
        actorId: session.user.id,
      }),
    );

    return ok({ ok: true });
  });
}
