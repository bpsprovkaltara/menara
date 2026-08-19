/**
 * Modul: Composition: periode-perencanaan.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPeriodePerencanaanRepository } from "@/infrastructure/database/repositories/PrismaPeriodePerencanaanRepository";
import { EnsurePeriodePerencanaanAktifDanBerikutnya } from "@/core/use-cases/periode-perencanaan/EnsurePeriodePerencanaanAktifDanBerikutnya";
import { FinalisasiPeriodePerencanaan } from "@/core/use-cases/periode-perencanaan/FinalisasiPeriodePerencanaan";
import { ListPeriodePerencanaan } from "@/core/use-cases/periode-perencanaan/ListPeriodePerencanaan";
import { FindPeriodePerencanaan } from "@/core/use-cases/periode-perencanaan/FindPeriodePerencanaan";

function buildRepository() {
  return new PrismaPeriodePerencanaanRepository(prisma);
}

export function resolveEnsurePeriodePerencanaanUseCase() {
  return new EnsurePeriodePerencanaanAktifDanBerikutnya(buildRepository());
}

export function resolveFinalisasiPeriodePerencanaanUseCase() {
  return new FinalisasiPeriodePerencanaan(
    buildRepository(),
    resolveEnsurePeriodePerencanaanUseCase()
  );
}

export function resolveListPeriodePerencanaanUseCase() {
  return new ListPeriodePerencanaan(buildRepository());
}

export function resolveFindPeriodePerencanaanUseCase() {
  return new FindPeriodePerencanaan(buildRepository());
}
