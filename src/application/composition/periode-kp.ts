/**
 * Composition root: periode-kenaikan-pangkat.
 * Satu-satunya tempat `new PrismaPeriodeKenaikanPangkatRepository()`.
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPeriodeKenaikanPangkatRepository } from "@/infrastructure/database/repositories/PrismaPeriodeKenaikanPangkatRepository";
import { ListPeriodeKenaikanPangkat } from "@/core/use-cases/periode-kp/ListPeriodeKenaikanPangkat";
import { UpsertPeriodeKenaikanPangkat } from "@/core/use-cases/periode-kp/UpsertPeriodeKenaikanPangkat";
import { DeletePeriodeKenaikanPangkat } from "@/core/use-cases/periode-kp/DeletePeriodeKenaikanPangkat";

function buildRepository() {
  return new PrismaPeriodeKenaikanPangkatRepository(prisma);
}

export function resolvePeriodeKenaikanPangkatRepository() {
  return buildRepository();
}

export function resolveListPeriodeKenaikanPangkatUseCase() {
  return new ListPeriodeKenaikanPangkat(buildRepository());
}

export function resolveUpsertPeriodeKenaikanPangkatUseCase() {
  return new UpsertPeriodeKenaikanPangkat(buildRepository());
}

export function resolveDeletePeriodeKenaikanPangkatUseCase() {
  return new DeletePeriodeKenaikanPangkat(buildRepository());
}
