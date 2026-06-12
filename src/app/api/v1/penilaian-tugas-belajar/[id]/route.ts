/**
 * Modul: API: /api/v1/penilaian-tugas-belajar/[id]
 * Tanggung jawab: Route handler REST; auth + use case.
 *
 * Penilaian tugas belajar dibentuk lewat `HitungSkorTugasBelajar`; DELETE saja.
 */

import { NextRequest, NextResponse } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { prisma } from "@/infrastructure/database/prisma/client";
import { NotFoundError } from "@/application/errors/NotFoundError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";

/** DELETE — Menghapus resource. */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorMapping(async () => {
    const s = await requireWrite();
    if (s instanceof NextResponse) return s;

    const { id } = await params;
    const existing = await prisma.penilaianTugasBelajar.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundError(`Penilaian tugas belajar dengan id "${id}" tidak ditemukan`);
    }
    await prisma.penilaianTugasBelajar.delete({ where: { id } });
    return NextResponse.json({ success: true });
  });
}
