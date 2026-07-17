/**
 * Composition root: rekomendasi-kepala.
 * Satu-satunya tempat `new PrismaRekomendasiKepalaRepository()`.
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaRekomendasiKepalaRepository } from "@/infrastructure/database/repositories/PrismaRekomendasiKepalaRepository";
import { UpsertRekomendasiKepala } from "@/core/use-cases/rekomendasi/UpsertRekomendasiKepala";
import { ListRekomendasiKepala } from "@/core/use-cases/rekomendasi/ListRekomendasiKepala";
import { DeleteRekomendasiKepala } from "@/core/use-cases/rekomendasi/DeleteRekomendasiKepala";

function buildRepository() {
  return new PrismaRekomendasiKepalaRepository(prisma);
}

export function resolveRekomendasiKepalaRepository() {
  return buildRepository();
}

export function resolveUpsertRekomendasiKepalaUseCase() {
  return new UpsertRekomendasiKepala(prisma, buildRepository());
}

export function resolveListRekomendasiKepalaUseCase() {
  return new ListRekomendasiKepala(buildRepository());
}

export function resolveDeleteRekomendasiKepalaUseCase() {
  return new DeleteRekomendasiKepala(buildRepository(), prisma);
}
