import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { prisma } from "@/infrastructure/database/prisma/client";
import { AdminRole } from "@/generated/prisma/client";

/** Penilaian mutasi dibentuk lewat `HitungSkorMutasi`; rute ini hanya DELETE. */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role === AdminRole.HR_VIEWER) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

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
