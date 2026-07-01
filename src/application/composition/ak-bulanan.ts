/**
 * Modul: Composition: ak-bulanan.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaAkBulananRepository } from "@/infrastructure/database/repositories/PrismaAkBulananRepository";
import { ListAkBulanan } from "@/core/use-cases/ak-bulanan/ListAkBulanan";
import { UpsertAkBulanan } from "@/core/use-cases/ak-bulanan/UpsertAkBulanan";
import { DeleteAkBulanan } from "@/core/use-cases/ak-bulanan/DeleteAkBulanan";

function buildRepository() {
  return new PrismaAkBulananRepository(prisma);
}

export function resolveListAkBulananUseCase() {
  return new ListAkBulanan(buildRepository());
}

export function resolveUpsertAkBulananUseCase() {
  return new UpsertAkBulanan(buildRepository(), prisma);
}

export function resolveDeleteAkBulananUseCase() {
  return new DeleteAkBulanan(buildRepository(), prisma);
}
