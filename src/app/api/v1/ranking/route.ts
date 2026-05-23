import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { prisma } from "@/infrastructure/database/prisma/client";
import { RankingKelayakan } from "@/core/use-cases/kelayakan/RankingKelayakan";
import { rankingKelayakanSchema } from "@/shared/validations/kelayakan.validation";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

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
