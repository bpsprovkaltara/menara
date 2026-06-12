/**
 * Modul: Composition: profil-pengembangan.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaProfilPengembanganRepository } from "@/infrastructure/database/repositories/PrismaProfilPengembanganRepository";
import { PrismaPegawaiRepository } from "@/infrastructure/database/repositories/PrismaPegawaiRepository";
import { GetProfilPengembangan } from "@/core/use-cases/profil-pengembangan/GetProfilPengembangan";
import { SetProfilPengembangan } from "@/core/use-cases/profil-pengembangan/SetProfilPengembangan";

function buildRepository() {
  return new PrismaProfilPengembanganRepository(prisma);
}

export function resolveGetProfilPengembanganUseCase() {
  return new GetProfilPengembangan(buildRepository());
}

export function resolveSetProfilPengembanganUseCase() {
  return new SetProfilPengembangan(buildRepository(), new PrismaPegawaiRepository(prisma));
}
