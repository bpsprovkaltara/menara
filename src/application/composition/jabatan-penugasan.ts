/**
 * Modul: Composition: jabatan-penugasan.ts
 * Tanggung jawab: Wiring use case katalog JabatanPenugasan + repository Prisma.
 * Berkas terpisah dari `tim-kerja.ts` (spec §5.1).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaJabatanPenugasanRepository } from "@/infrastructure/database/repositories/PrismaJabatanPenugasanRepository";
import { ListJabatanPenugasan } from "@/core/use-cases/tim-kerja/ListJabatanPenugasan";
import { CreateJabatanPenugasan } from "@/core/use-cases/tim-kerja/CreateJabatanPenugasan";
import { UpdateJabatanPenugasan } from "@/core/use-cases/tim-kerja/UpdateJabatanPenugasan";
import { DeleteJabatanPenugasan } from "@/core/use-cases/tim-kerja/DeleteJabatanPenugasan";

function buildJabatanPenugasanRepository() {
  return new PrismaJabatanPenugasanRepository(prisma);
}

export function resolveListJabatanPenugasanUseCase() {
  return new ListJabatanPenugasan(buildJabatanPenugasanRepository());
}
export function resolveCreateJabatanPenugasanUseCase() {
  return new CreateJabatanPenugasan(buildJabatanPenugasanRepository());
}
export function resolveUpdateJabatanPenugasanUseCase() {
  return new UpdateJabatanPenugasan(buildJabatanPenugasanRepository());
}
export function resolveDeleteJabatanPenugasanUseCase() {
  return new DeleteJabatanPenugasan(buildJabatanPenugasanRepository());
}
