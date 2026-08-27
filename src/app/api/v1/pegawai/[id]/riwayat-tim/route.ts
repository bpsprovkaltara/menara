/**
 * Modul: API: /api/v1/pegawai/[id]/riwayat-tim
 * Tanggung jawab: Daftar riwayat keanggotaan tim pegawai. requireDashboardRead
 * + object-level scope (pegawai di luar subtree KEPALA → 404).
 */

import { NextRequest } from "next/server";
import {
  requireDashboardRead,
  resolveUnitScopeForSession,
} from "@/shared/lib/authz";
import { resolveListRiwayatTimPegawaiUseCase } from "@/application/composition/tim-kerja";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";

interface Params {
  params: Promise<{ id: string }>;
}

/** GET — Riwayat tim pegawai (urut tglMulai desc, + nama tim/fungsi). */
export async function GET(_req: NextRequest, ctx: Params) {
  return withErrorMapping(async () => {
    const session = await requireDashboardRead();
    const { id: pegawaiId } = await ctx.params;
    const unitKerjaIds = await resolveUnitScopeForSession(session);

    const useCase = resolveListRiwayatTimPegawaiUseCase();
    const { rows } = unwrap(
      await useCase.execute({ pegawaiId, unitKerjaIds }),
    );

    return ok(
      rows.map((r) => ({
        keanggotaan: r.keanggotaan.toJSON(),
        timNama: r.timNama,
        fungsiKode: r.fungsiKode,
        fungsiNama: r.fungsiNama,
      })),
    );
  });
}
