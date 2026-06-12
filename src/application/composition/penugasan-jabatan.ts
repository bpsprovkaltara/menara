/**
 * Modul: Composition: penugasan-jabatan.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPenugasanJabatanRepository } from "@/infrastructure/database/repositories/PrismaPenugasanJabatanRepository";
import { CreatePenugasanJabatan } from "@/core/use-cases/penugasan-jabatan/CreatePenugasanJabatan";
import { ListPenugasanJabatan } from "@/core/use-cases/penugasan-jabatan/ListPenugasanJabatan";
import { UpdatePenugasanJabatan } from "@/core/use-cases/penugasan-jabatan/UpdatePenugasanJabatan";
import { DeletePenugasanJabatan } from "@/core/use-cases/penugasan-jabatan/DeletePenugasanJabatan";

function buildRepository() {
  return new PrismaPenugasanJabatanRepository(prisma);
}

export function resolveCreatePenugasanJabatanUseCase() {
  return new CreatePenugasanJabatan(buildRepository());
}

export function resolveListPenugasanJabatanUseCase() {
  return new ListPenugasanJabatan(buildRepository());
}

export function resolveUpdatePenugasanJabatanUseCase() {
  return new UpdatePenugasanJabatan(buildRepository());
}

export function resolveDeletePenugasanJabatanUseCase() {
  return new DeletePenugasanJabatan(buildRepository());
}
