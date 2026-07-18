/**
 * Modul: Composition: pegawai.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPegawaiRepository } from "@/infrastructure/database/repositories/PrismaPegawaiRepository";
import { CreatePegawai } from "@/core/use-cases/pegawai/CreatePegawai";
import { ListPegawai } from "@/core/use-cases/pegawai/ListPegawai";
import { GetPegawai } from "@/core/use-cases/pegawai/GetPegawai";
import { UpdatePegawai } from "@/core/use-cases/pegawai/UpdatePegawai";
import { DeletePegawai } from "@/core/use-cases/pegawai/DeletePegawai";
import { StatusDataKepegawaian } from "@/core/use-cases/pegawai/KesehatanDataPegawai";

function buildRepository() {
  return new PrismaPegawaiRepository(prisma);
}

export function resolveCreatePegawaiUseCase() {
  return new CreatePegawai(buildRepository());
}

export function resolveListPegawaiUseCase() {
  return new ListPegawai(buildRepository());
}

export function resolveGetPegawaiUseCase() {
  return new GetPegawai(buildRepository());
}

export function resolveUpdatePegawaiUseCase() {
  return new UpdatePegawai(buildRepository());
}

export function resolveDeletePegawaiUseCase() {
  return new DeletePegawai(buildRepository());
}

export function resolveStatusDataKepegawaianUseCase() {
  return new StatusDataKepegawaian(prisma);
}

/** @deprecated Gunakan resolveStatusDataKepegawaianUseCase. */
export const resolveKesehatanDataPegawaiUseCase = resolveStatusDataKepegawaianUseCase;
