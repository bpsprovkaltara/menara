/**
 * Modul: Composition: kelayakan.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { RankingKelayakan } from "@/core/use-cases/kelayakan/RankingKelayakan";

export function resolveRankingKelayakanUseCase() {
  return new RankingKelayakan(prisma);
}
