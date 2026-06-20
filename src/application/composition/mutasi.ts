/**
 * Modul: Composition: mutasi.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPenilaianMutasiRepository } from "@/infrastructure/database/repositories/PrismaPenilaianMutasiRepository";
import { HitungSkorMutasi } from "@/core/use-cases/mutasi/HitungSkorMutasi";
import { ListPenilaianMutasi } from "@/core/use-cases/mutasi/ListPenilaianMutasi";
import { RescoreSemuaMutasiUntukPeriode } from "@/core/use-cases/mutasi/RescoreSemuaUntukPeriode";
import { DeletePenilaianMutasi } from "@/core/use-cases/mutasi/DeletePenilaianMutasi";

function buildRepository() {
  return new PrismaPenilaianMutasiRepository(prisma);
}

export function resolveHitungSkorMutasiUseCase() {
  return new HitungSkorMutasi(prisma, buildRepository());
}

export function resolveListPenilaianMutasiUseCase() {
  return new ListPenilaianMutasi(buildRepository());
}

export function resolveRescoreSemuaMutasiUntukPeriodeUseCase() {
  return new RescoreSemuaMutasiUntukPeriode(prisma, buildRepository());
}

export function resolveDeletePenilaianMutasiUseCase() {
  return new DeletePenilaianMutasi(buildRepository());
}
