/**
 * Modul: Composition: mutasi.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPenilaianMutasiRepository } from "@/infrastructure/database/repositories/PrismaPenilaianMutasiRepository";
import { PrismaMutasiQuery } from "@/infrastructure/database/repositories/PrismaMutasiQuery";
import { PrismaMutasiPageQuery } from "@/infrastructure/database/repositories/PrismaMutasiPageQuery";
import { HitungSkorMutasi } from "@/core/use-cases/mutasi/HitungSkorMutasi";
import { ListPenilaianMutasi } from "@/core/use-cases/mutasi/ListPenilaianMutasi";
import { RescoreSemuaMutasiUntukPeriode } from "@/core/use-cases/mutasi/RescoreSemuaUntukPeriode";
import { DeletePenilaianMutasi } from "@/core/use-cases/mutasi/DeletePenilaianMutasi";
import { GetProfilPegawaiPageData } from "@/core/use-cases/mutasi/GetProfilPegawaiPageData";
import { GetProfilPegawaiDetail } from "@/core/use-cases/mutasi/GetProfilPegawaiDetail";

function buildRepository() {
  return new PrismaPenilaianMutasiRepository(prisma);
}

function buildQuery() {
  return new PrismaMutasiQuery(prisma);
}

function buildPageQuery() {
  return new PrismaMutasiPageQuery(prisma);
}

export function resolveGetProfilPegawaiPageDataUseCase() {
  return new GetProfilPegawaiPageData(buildPageQuery());
}

export function resolveGetProfilPegawaiDetailUseCase() {
  return new GetProfilPegawaiDetail(buildPageQuery());
}

export function resolveHitungSkorMutasiUseCase() {
  return new HitungSkorMutasi(buildQuery(), buildRepository());
}

export function resolveListPenilaianMutasiUseCase() {
  return new ListPenilaianMutasi(buildRepository());
}

export function resolveRescoreSemuaMutasiUntukPeriodeUseCase() {
  return new RescoreSemuaMutasiUntukPeriode(buildQuery(), buildRepository());
}

export function resolveDeletePenilaianMutasiUseCase() {
  return new DeletePenilaianMutasi(buildRepository());
}
