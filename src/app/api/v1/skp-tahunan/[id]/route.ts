import { NextRequest, NextResponse } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { prisma } from "@/infrastructure/database/prisma/client";

/**
 * SKP tahunan dimutasi lewat upsert (POST `/api/v1/skp-tahunan`); rute ini
 * hanya menyediakan DELETE agar admin dapat membatalkan baris yang keliru.
 */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const s = await requireWrite();
  if (s instanceof NextResponse) return s;

  const { id } = await params;
  const existing = await prisma.skpTahunan.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json(
      { error: `SKP tahunan dengan id "${id}" tidak ditemukan` },
      { status: 404 }
    );
  }
  await prisma.skpTahunan.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
