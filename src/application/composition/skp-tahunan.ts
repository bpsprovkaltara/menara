/**
 * Modul: Composition: skp-tahunan.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { PrismaSkpTahunanRepository } from "@/infrastructure/database/repositories/PrismaSkpTahunanRepository";
import { PrismaPegawaiRepository } from "@/infrastructure/database/repositories/PrismaPegawaiRepository";
import { ListSkpTahunan } from "@/core/use-cases/skp-tahunan/ListSkpTahunan";
import { SetSkpTahunan } from "@/core/use-cases/skp-tahunan/SetSkpTahunan";

function buildRepository() {
  return new PrismaSkpTahunanRepository();
}

export function resolveListSkpTahunanUseCase() {
  return new ListSkpTahunan(buildRepository());
}

export function resolveSetSkpTahunanUseCase() {
  return new SetSkpTahunan(buildRepository(), new PrismaPegawaiRepository());
}
