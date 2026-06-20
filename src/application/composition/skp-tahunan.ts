/**
 * Modul: Composition: skp-tahunan.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaSkpTahunanRepository } from "@/infrastructure/database/repositories/PrismaSkpTahunanRepository";
import { PrismaPegawaiRepository } from "@/infrastructure/database/repositories/PrismaPegawaiRepository";
import { ListSkpTahunan } from "@/core/use-cases/skp-tahunan/ListSkpTahunan";
import { SetSkpTahunan } from "@/core/use-cases/skp-tahunan/SetSkpTahunan";
import { DeleteSkpTahunan } from "@/core/use-cases/skp-tahunan/DeleteSkpTahunan";

function buildRepository() {
  return new PrismaSkpTahunanRepository(prisma);
}

export function resolveListSkpTahunanUseCase() {
  return new ListSkpTahunan(buildRepository());
}

export function resolveSetSkpTahunanUseCase() {
  return new SetSkpTahunan(buildRepository(), new PrismaPegawaiRepository(prisma));
}

export function resolveDeleteSkpTahunanUseCase() {
  return new DeleteSkpTahunan(buildRepository());
}
