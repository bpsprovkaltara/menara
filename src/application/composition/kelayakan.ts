/**
 * Modul: Composition: kelayakan.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaKelayakanQuery } from "@/infrastructure/database/repositories/PrismaKelayakanQuery";
import { RankingKelayakan } from "@/core/use-cases/kelayakan/RankingKelayakan";
import { ListPeriodePenilaian } from "@/core/use-cases/kelayakan/ListPeriodePenilaian";

export function resolveRankingKelayakanUseCase() {
  return new RankingKelayakan(new PrismaKelayakanQuery(prisma));
}

export function resolveListPeriodePenilaianUseCase() {
  return new ListPeriodePenilaian(new PrismaKelayakanQuery(prisma));
}
