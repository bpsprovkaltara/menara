/**
 * Modul: Composition: dokumen-kepegawaian.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaDokumenKepegawaianRepository } from "@/infrastructure/database/repositories/PrismaDokumenKepegawaianRepository";
import { CreateDokumenKepegawaian } from "@/core/use-cases/dokumen-kepegawaian/CreateDokumenKepegawaian";
import { ListDokumenKepegawaian } from "@/core/use-cases/dokumen-kepegawaian/ListDokumenKepegawaian";
import { GetDokumenKepegawaian } from "@/core/use-cases/dokumen-kepegawaian/GetDokumenKepegawaian";
import { UpdateDokumenKepegawaian } from "@/core/use-cases/dokumen-kepegawaian/UpdateDokumenKepegawaian";
import { DeleteDokumenKepegawaian } from "@/core/use-cases/dokumen-kepegawaian/DeleteDokumenKepegawaian";

function buildRepository() {
  return new PrismaDokumenKepegawaianRepository(prisma);
}

export function resolveCreateDokumenKepegawaianUseCase() {
  return new CreateDokumenKepegawaian(buildRepository());
}

export function resolveListDokumenKepegawaianUseCase() {
  return new ListDokumenKepegawaian(buildRepository());
}

export function resolveGetDokumenKepegawaianUseCase() {
  return new GetDokumenKepegawaian(buildRepository());
}

export function resolveUpdateDokumenKepegawaianUseCase() {
  return new UpdateDokumenKepegawaian(buildRepository());
}

export function resolveDeleteDokumenKepegawaianUseCase() {
  return new DeleteDokumenKepegawaian(buildRepository());
}
