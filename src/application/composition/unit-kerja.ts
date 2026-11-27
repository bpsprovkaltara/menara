/**
 * Modul: Composition: unit-kerja.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaUnitKerjaRepository } from "@/infrastructure/database/repositories/PrismaUnitKerjaRepository";
import { PrismaUnitKerjaKepalaStore } from "@/infrastructure/database/repositories/PrismaUnitKerjaKepalaStore";
import { PrismaPetaJabatanRepository } from "@/infrastructure/database/repositories/PrismaPetaJabatanRepository";
import { CreateUnitKerja } from "@/core/use-cases/unit-kerja/CreateUnitKerja";
import { ListUnitKerja } from "@/core/use-cases/unit-kerja/ListUnitKerja";
import { GetUnitKerja } from "@/core/use-cases/unit-kerja/GetUnitKerja";
import { UpdateUnitKerja } from "@/core/use-cases/unit-kerja/UpdateUnitKerja";
import { DeleteUnitKerja } from "@/core/use-cases/unit-kerja/DeleteUnitKerja";
import { PrismaJabatanKabagUmumStore } from "@/infrastructure/database/repositories/PrismaJabatanKabagUmumStore";
import { TetapkanJabatanKabagUmum } from "@/core/use-cases/unit-kerja/TetapkanJabatanKabagUmum";
import { TetapkanKepalaUnit } from "@/core/use-cases/unit-kerja/TetapkanKepalaUnit";
import { PohonUnitKerja } from "@/core/use-cases/unit-kerja/PohonUnitKerja";
import { PetaJabatan } from "@/core/use-cases/abk/PetaJabatan";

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

export function resolveTetapkanKepalaUnitUseCase() {
  return new TetapkanKepalaUnit(buildRepository(), new PrismaUnitKerjaKepalaStore(prisma));
}

export function resolvePohonUnitKerjaUseCase() {
  return new PohonUnitKerja(
    async (tahun) => {
      const result = await new PetaJabatan(
        new PrismaPetaJabatanRepository(prisma)
      ).execute({ tahun, allSatker: true });
      if (!result.ok) throw result.error;
      return result.value;
    },
    async () => {
      const rows = await prisma.unitKerja.findMany({
        where: { deletedAt: null },
        select: { id: true, code: true, name: true, level: true },
        orderBy: [{ level: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
      });
      return rows;
    }
  );
}

export function resolveJabatanKabagUmumStore() {
  return new PrismaJabatanKabagUmumStore(prisma);
}

export function resolveTetapkanJabatanKabagUmumUseCase() {
  return new TetapkanJabatanKabagUmum(resolveJabatanKabagUmumStore());
}
