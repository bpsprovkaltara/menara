import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/shared/lib/authz";
import { prisma } from "@/infrastructure/database/prisma/client";
import { RankingKelayakan } from "@/core/use-cases/kelayakan/RankingKelayakan";
import { rankingKelayakanSchema } from "@/shared/validations/kelayakan.validation";
import { AdminRole } from "@/generated/prisma/client";

export async function GET(req: NextRequest) {
  const s = await requireRole([AdminRole.SUPER_ADMIN, AdminRole.HR_ADMIN, AdminRole.HR_VIEWER]);
  if (s instanceof NextResponse) return s;

  const parsed = rankingKelayakanSchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const data = await new RankingKelayakan(prisma).execute(
    parsed.data.modul,
    parsed.data.periode
  );

  return NextResponse.json({ success: true, data });
}
