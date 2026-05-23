import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPenilaianTugasBelajarRepository } from "@/infrastructure/database/repositories/PrismaPenilaianTugasBelajarRepository";
import { RescoreSemuaTugasBelajarUntukPeriode } from "@/core/use-cases/tugas-belajar/RescoreSemuaUntukPeriode";
import { rescoreBatchSchema } from "@/shared/validations/rescore-batch.validation";
import { AdminRole } from "@/generated/prisma/client";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role === AdminRole.HR_VIEWER) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = rescoreBatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const useCase = new RescoreSemuaTugasBelajarUntukPeriode(
    prisma,
    new PrismaPenilaianTugasBelajarRepository()
  );
  const hasil = await useCase.execute(parsed.data.periode);
  return NextResponse.json({ success: true, data: hasil });
}
