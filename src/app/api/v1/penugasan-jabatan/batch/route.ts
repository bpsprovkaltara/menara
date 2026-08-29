/**
 * Modul: API: /api/v1/penugasan-jabatan/batch
 * Tanggung jawab: Penempatan banyak pegawai sekaligus dari papan penempatan.
 *   Seluruh batch dijalankan dalam satu transaksi; satu baris gagal berarti
 *   tidak ada yang tersimpan.
 */

import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { resolveTempatkanPegawaiMassalUseCase } from "@/application/composition/penugasan-jabatan";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { created } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { penempatanMassalSchema } from "@/shared/validations/penugasan-jabatan.validation";

export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    await requireWrite();

    const body = await req.json().catch(() => null);
    const parsed = penempatanMassalSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const hasil = unwrap(
      await resolveTempatkanPegawaiMassalUseCase().execute({
        satkerId: parsed.data.satkerId,
        baris: parsed.data.baris.map((row) => ({
          pegawaiId: row.pegawaiId,
          formasiJabatanId: row.formasiJabatanId,
          statusPengisian: row.statusPengisian,
          tglMulai: row.tglMulai ?? null,
        })),
      })
    );

    return created(hasil);
  });
}
