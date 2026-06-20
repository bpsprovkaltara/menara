/**
 * Modul: Composition: tugas-belajar.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPenilaianTugasBelajarRepository } from "@/infrastructure/database/repositories/PrismaPenilaianTugasBelajarRepository";
import { HitungSkorTugasBelajar } from "@/core/use-cases/tugas-belajar/HitungSkorTugasBelajar";
import { ListPenilaianTugasBelajar } from "@/core/use-cases/tugas-belajar/ListPenilaianTugasBelajar";
import { RescoreSemuaTugasBelajarUntukPeriode } from "@/core/use-cases/tugas-belajar/RescoreSemuaUntukPeriode";
import { DeletePenilaianTugasBelajar } from "@/core/use-cases/tugas-belajar/DeletePenilaianTugasBelajar";

function buildRepository() {
  return new PrismaPenilaianTugasBelajarRepository(prisma);
}

export function resolveHitungSkorTugasBelajarUseCase() {
  return new HitungSkorTugasBelajar(prisma, buildRepository());
}

export function resolveListPenilaianTugasBelajarUseCase() {
  return new ListPenilaianTugasBelajar(buildRepository());
}

export function resolveRescoreSemuaTugasBelajarUntukPeriodeUseCase() {
  return new RescoreSemuaTugasBelajarUntukPeriode(prisma, buildRepository());
}

export function resolveDeletePenilaianTugasBelajarUseCase() {
  return new DeletePenilaianTugasBelajar(buildRepository());
}
