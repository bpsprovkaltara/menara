import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/shared/lib/authz";
import { prisma } from "@/infrastructure/database/prisma/client";
import { RekapSelisih } from "@/core/use-cases/abk/RekapSelisih";
import { ValidasiExisting } from "@/core/use-cases/abk/ValidasiExisting";
import { rekapAbkSchema } from "@/shared/validations/kebutuhan-pegawai.validation";
import { AdminRole } from "@/generated/prisma/client";

export async function GET(req: NextRequest) {
  const s = await requireRole([AdminRole.SUPER_ADMIN, AdminRole.HR_ADMIN, AdminRole.HR_VIEWER]);
  if (s instanceof NextResponse) return s;

  const { searchParams } = req.nextUrl;
  const parsed = rekapAbkSchema.safeParse(Object.fromEntries(searchParams));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const [rekap, validasi] = await Promise.all([
    new RekapSelisih(prisma).execute(parsed.data),
    new ValidasiExisting(prisma).execute(parsed.data.tahun),
  ]);

  return NextResponse.json({ success: true, data: { rekap, validasi } });
}
