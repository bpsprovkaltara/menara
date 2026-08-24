/**
 * Modul: Composition: unit-kerja.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaUnitKerjaRepository } from "@/infrastructure/database/repositories/PrismaUnitKerjaRepository";
import { CreateUnitKerja } from "@/core/use-cases/unit-kerja/CreateUnitKerja";
import { ListUnitKerja } from "@/core/use-cases/unit-kerja/ListUnitKerja";
import { GetUnitKerja } from "@/core/use-cases/unit-kerja/GetUnitKerja";
import { UpdateUnitKerja } from "@/core/use-cases/unit-kerja/UpdateUnitKerja";
import { DeleteUnitKerja } from "@/core/use-cases/unit-kerja/DeleteUnitKerja";
import { TandaiSlotKepala } from "@/core/use-cases/unit-kerja/TandaiSlotKepala";
import { TetapkanKepalaSatker } from "@/core/use-cases/unit-kerja/TetapkanKepalaSatker";

function buildRepository() {
  return new PrismaUnitKerjaRepository(prisma);
}

export function resolveCreateUnitKerjaUseCase() {
  return new CreateUnitKerja(buildRepository());
}

export function resolveListUnitKerjaUseCase() {
  return new ListUnitKerja(buildRepository());
}

export function resolveGetUnitKerjaUseCase() {
  return new GetUnitKerja(buildRepository());
}

export function resolveUpdateUnitKerjaUseCase() {
  return new UpdateUnitKerja(buildRepository());
}

export function resolveDeleteUnitKerjaUseCase() {
  return new DeleteUnitKerja(buildRepository());
}

export function resolveTandaiSlotKepalaUseCase() {
  return new TandaiSlotKepala(prisma, buildRepository());
}

export function resolveTetapkanKepalaSatkerUseCase() {
  return new TetapkanKepalaSatker(prisma, buildRepository());
}
