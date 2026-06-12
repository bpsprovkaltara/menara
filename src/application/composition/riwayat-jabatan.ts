/**
 * Modul: Composition: riwayat-jabatan.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaRiwayatJabatanRepository } from "@/infrastructure/database/repositories/PrismaRiwayatJabatanRepository";
import { CreateRiwayatJabatan } from "@/core/use-cases/riwayat-jabatan/CreateRiwayatJabatan";
import { ListRiwayatJabatan } from "@/core/use-cases/riwayat-jabatan/ListRiwayatJabatan";
import { GetRiwayatJabatan } from "@/core/use-cases/riwayat-jabatan/GetRiwayatJabatan";
import { UpdateRiwayatJabatan } from "@/core/use-cases/riwayat-jabatan/UpdateRiwayatJabatan";
import { DeleteRiwayatJabatan } from "@/core/use-cases/riwayat-jabatan/DeleteRiwayatJabatan";

function buildRepository() {
  return new PrismaRiwayatJabatanRepository(prisma);
}

export function resolveCreateRiwayatJabatanUseCase() {
  return new CreateRiwayatJabatan(buildRepository());
}

export function resolveListRiwayatJabatanUseCase() {
  return new ListRiwayatJabatan(buildRepository());
}

export function resolveGetRiwayatJabatanUseCase() {
  return new GetRiwayatJabatan(buildRepository());
}

export function resolveUpdateRiwayatJabatanUseCase() {
  return new UpdateRiwayatJabatan(buildRepository());
}

export function resolveDeleteRiwayatJabatanUseCase() {
  return new DeleteRiwayatJabatan(buildRepository());
}
