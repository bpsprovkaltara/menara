import { NextRequest, NextResponse } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { prisma } from "@/infrastructure/database/prisma/client";

/** Penilaian mutasi dibentuk lewat `HitungSkorMutasi`; rute ini hanya DELETE. */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const s = await requireWrite();
  if (s instanceof NextResponse) return s;

  const { id } = await params;
  const existing = await prisma.penilaianMutasi.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json(
      { error: `Penilaian mutasi dengan id "${id}" tidak ditemukan` },
      { status: 404 }
    );
  }
  await prisma.penilaianMutasi.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
