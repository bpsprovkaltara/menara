/**
 * Modul: Composition: formasi-jabatan.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaFormasiJabatanRepository } from "@/infrastructure/database/repositories/PrismaFormasiJabatanRepository";
import { CreateFormasiJabatan } from "@/core/use-cases/formasi-jabatan/CreateFormasiJabatan";
import { ListFormasiJabatan } from "@/core/use-cases/formasi-jabatan/ListFormasiJabatan";
import { GetFormasiJabatan } from "@/core/use-cases/formasi-jabatan/GetFormasiJabatan";
import { UpdateFormasiJabatan } from "@/core/use-cases/formasi-jabatan/UpdateFormasiJabatan";
import { DeleteFormasiJabatan } from "@/core/use-cases/formasi-jabatan/DeleteFormasiJabatan";

function buildRepository() {
  return new PrismaFormasiJabatanRepository(prisma);
}

export function resolveCreateFormasiJabatanUseCase() {
  return new CreateFormasiJabatan(buildRepository());
}

export function resolveListFormasiJabatanUseCase() {
  return new ListFormasiJabatan(buildRepository());
}

export function resolveGetFormasiJabatanUseCase() {
  return new GetFormasiJabatan(buildRepository());
}

export function resolveUpdateFormasiJabatanUseCase() {
  return new UpdateFormasiJabatan(buildRepository());
}

export function resolveDeleteFormasiJabatanUseCase() {
  return new DeleteFormasiJabatan(buildRepository());
}
