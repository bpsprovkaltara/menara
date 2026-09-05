/**
 * Modul: Composition: penugasan-jabatan.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPenugasanJabatanRepository } from "@/infrastructure/database/repositories/PrismaPenugasanJabatanRepository";
import { PrismaPenugasanJabatanQuery } from "@/infrastructure/database/repositories/PrismaPenugasanJabatanQuery";
import { PrismaPenugasanJabatanStore } from "@/infrastructure/database/repositories/PrismaPenugasanJabatanStore";
import { CreatePenugasanJabatan } from "@/core/use-cases/penugasan-jabatan/CreatePenugasanJabatan";
import { ListPenugasanJabatan } from "@/core/use-cases/penugasan-jabatan/ListPenugasanJabatan";
import { UpdatePenugasanJabatan } from "@/core/use-cases/penugasan-jabatan/UpdatePenugasanJabatan";
import { DeletePenugasanJabatan } from "@/core/use-cases/penugasan-jabatan/DeletePenugasanJabatan";
import {
  PapanPenempatan,
  TempatkanPegawaiMassal,
} from "@/core/use-cases/penugasan-jabatan/PapanPenempatan";
import { AntreanBelumDitempatkan } from "@/core/use-cases/penugasan-jabatan/AntreanBelumDitempatkan";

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

export function resolvePapanPenempatanUseCase() {
  return new PapanPenempatan(new PrismaPenugasanJabatanQuery(prisma));
}

export function resolveTempatkanPegawaiMassalUseCase() {
  return new TempatkanPegawaiMassal(new PrismaPenugasanJabatanStore(prisma));
}

export function resolveAntreanBelumDitempatkanUseCase() {
  return new AntreanBelumDitempatkan(new PrismaPenugasanJabatanQuery(prisma));
}
