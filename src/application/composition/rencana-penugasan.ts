/**
 * Modul: Composition: rencana-penugasan.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaRencanaPenugasanRepository } from "@/infrastructure/database/repositories/PrismaRencanaPenugasanRepository";
import { CreateRencanaPenugasan } from "@/core/use-cases/rencana-penugasan/CreateRencanaPenugasan";
import { ListRencanaPenugasan } from "@/core/use-cases/rencana-penugasan/ListRencanaPenugasan";
import { UpdateRencanaPenugasan } from "@/core/use-cases/rencana-penugasan/UpdateRencanaPenugasan";
import { DeleteRencanaPenugasan } from "@/core/use-cases/rencana-penugasan/DeleteRencanaPenugasan";
import { RealisasiRencanaPenugasan } from "@/core/use-cases/rencana-penugasan/RealisasiRencanaPenugasan";

function buildRepository() {
  return new PrismaRencanaPenugasanRepository(prisma);
}

export function resolveCreateRencanaPenugasanUseCase() {
  return new CreateRencanaPenugasan(buildRepository());
}

export function resolveListRencanaPenugasanUseCase() {
  return new ListRencanaPenugasan(buildRepository());
}

export function resolveUpdateRencanaPenugasanUseCase() {
  return new UpdateRencanaPenugasan(buildRepository());
}

export function resolveDeleteRencanaPenugasanUseCase() {
  return new DeleteRencanaPenugasan(buildRepository());
}

export function resolveRealisasiRencanaPenugasanUseCase() {
  return new RealisasiRencanaPenugasan(buildRepository());
}
