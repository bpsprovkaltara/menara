import { NextRequest, NextResponse } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { prisma } from "@/infrastructure/database/prisma/client";

/** Penilaian tugas belajar dibentuk lewat `HitungSkorTugasBelajar`; DELETE saja. */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const s = await requireWrite();
  if (s instanceof NextResponse) return s;

  const { id } = await params;
  const existing = await prisma.penilaianTugasBelajar.findUnique({
    where: { id },
  });
  if (!existing) {
    return NextResponse.json(
      { error: `Penilaian tugas belajar dengan id "${id}" tidak ditemukan` },
      { status: 404 }
    );
  }
  await prisma.penilaianTugasBelajar.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
