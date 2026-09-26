/**
 * Composition root: rekomendasi-kepala.
 * Satu-satunya tempat `new PrismaRekomendasiKepalaRepository()`.
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaRekomendasiKepalaRepository } from "@/infrastructure/database/repositories/PrismaRekomendasiKepalaRepository";
import { PrismaRekomendasiKepalaStore } from "@/infrastructure/database/repositories/PrismaRekomendasiKepalaStore";
import { UpsertRekomendasiKepala } from "@/core/use-cases/rekomendasi/UpsertRekomendasiKepala";
import { ListRekomendasiKepala } from "@/core/use-cases/rekomendasi/ListRekomendasiKepala";
import { DeleteRekomendasiKepala } from "@/core/use-cases/rekomendasi/DeleteRekomendasiKepala";

function buildRepository() {
  return new PrismaRekomendasiKepalaRepository(prisma);
}

function buildStore() {
  return new PrismaRekomendasiKepalaStore(prisma);
}

export function resolveRekomendasiKepalaRepository() {
  return buildRepository();
}

export function resolveUpsertRekomendasiKepalaUseCase() {
  return new UpsertRekomendasiKepala(buildRepository(), buildStore());
}

export function resolveListRekomendasiKepalaUseCase() {
  return new ListRekomendasiKepala(
    buildRepository(),
    () =>
      prisma.unitKerja.findMany({
        where: { deletedAt: null },
        select: { id: true, parentId: true, kepalaId: true },
      }),
    async (pegawaiIds) => {
      const rows = await prisma.pegawai.findMany({
        where: { id: { in: pegawaiIds } },
        select: { id: true, unitKerjaId: true },
      });
      return new Map(
        rows.map((r) => [r.id, { unitKerjaId: r.unitKerjaId }])
      );
    }
  );
}

export function resolveDeleteRekomendasiKepalaUseCase() {
  return new DeleteRekomendasiKepala(buildRepository(), buildStore());
}
