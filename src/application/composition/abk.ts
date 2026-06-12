/**
 * Modul: Composition: abk.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { RekapSelisih } from "@/core/use-cases/abk/RekapSelisih";
import { ValidasiExisting } from "@/core/use-cases/abk/ValidasiExisting";
import { RekomendasiPenugasan } from "@/core/use-cases/abk/RekomendasiPenugasan";

export function resolveRekapSelisihUseCase() {
  return new RekapSelisih(prisma);
}

export function resolveValidasiExistingUseCase() {
  return new ValidasiExisting(prisma);
}

export function resolveRekomendasiPenugasanUseCase() {
  return new RekomendasiPenugasan(prisma);
}
