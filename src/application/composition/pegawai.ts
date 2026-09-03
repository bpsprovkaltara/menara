/**
 * Modul: Composition: pegawai.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPegawaiRepository } from "@/infrastructure/database/repositories/PrismaPegawaiRepository";
import { PrismaKesehatanDataPegawaiQuery } from "@/infrastructure/database/repositories/PrismaKesehatanDataPegawaiQuery";
import { PrismaPetaJabatanRepository } from "@/infrastructure/database/repositories/PrismaPetaJabatanRepository";
import { CreatePegawai } from "@/core/use-cases/pegawai/CreatePegawai";
import { ListPegawai } from "@/core/use-cases/pegawai/ListPegawai";
import { GetPegawai } from "@/core/use-cases/pegawai/GetPegawai";
import { UpdatePegawai } from "@/core/use-cases/pegawai/UpdatePegawai";
import { DeletePegawai } from "@/core/use-cases/pegawai/DeletePegawai";
import { StatusDataKepegawaian } from "@/core/use-cases/pegawai/KesehatanDataPegawai";
import { PetaJabatan } from "@/core/use-cases/abk/PetaJabatan";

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
  return new StatusDataKepegawaian(
    new PrismaKesehatanDataPegawaiQuery(prisma),
    async (tahun) => {
      const result = await new PetaJabatan(
        new PrismaPetaJabatanRepository(prisma)
      ).execute({ tahun, allSatker: true });
      if (!result.ok) throw result.error;
      return result.value;
    }
  );
}

/** @deprecated Gunakan resolveStatusDataKepegawaianUseCase. */
export const resolveKesehatanDataPegawaiUseCase = resolveStatusDataKepegawaianUseCase;
