import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { prisma } from "@/infrastructure/database/prisma/client";
import { AdminRole } from "@/generated/prisma/client";

/**
 * SKP tahunan dimutasi lewat upsert (POST `/api/v1/skp-tahunan`); rute ini
 * hanya menyediakan DELETE agar admin dapat membatalkan baris yang keliru.
 */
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
