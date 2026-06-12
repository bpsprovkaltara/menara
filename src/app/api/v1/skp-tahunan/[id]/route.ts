/**
 * Modul: API: /api/v1/skp-tahunan/[id]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 *
 * SKP tahunan dimutasi lewat upsert (POST `/api/v1/skp-tahunan`); rute ini
 * hanya menyediakan DELETE agar admin dapat membatalkan baris yang keliru.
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
    const existing = await prisma.skpTahunan.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError(`SKP tahunan dengan id "${id}" tidak ditemukan`);
    }
    await prisma.skpTahunan.delete({ where: { id } });
    return NextResponse.json({ success: true });
  });
}
