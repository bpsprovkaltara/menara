import { NextRequest, NextResponse } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPenilaianMutasiRepository } from "@/infrastructure/database/repositories/PrismaPenilaianMutasiRepository";
import { RescoreSemuaMutasiUntukPeriode } from "@/core/use-cases/mutasi/RescoreSemuaUntukPeriode";
import { rescoreBatchSchema } from "@/shared/validations/rescore-batch.validation";

export async function POST(req: NextRequest) {
  const s = await requireWrite();
  if (s instanceof NextResponse) return s;

  const body = await req.json().catch(() => null);
  const parsed = rescoreBatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const useCase = new RescoreSemuaMutasiUntukPeriode(
    prisma,
    new PrismaPenilaianMutasiRepository()
  );
  const hasil = await useCase.execute(parsed.data.periode);
  return NextResponse.json({ success: true, data: hasil });
}
