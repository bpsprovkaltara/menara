/**
 * Modul: Composition: pegawai.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPegawaiRepository } from "@/infrastructure/database/repositories/PrismaPegawaiRepository";
import { PrismaUserAccountRepository } from "@/infrastructure/database/repositories/PrismaUserAccountRepository";
import { CreatePegawaiAccount } from "@/core/use-cases/pegawai/CreatePegawaiAccount";
import { TogglePegawaiAccountStatus } from "@/core/use-cases/pegawai/TogglePegawaiAccountStatus";
import { ResetPegawaiAccountPassword } from "@/core/use-cases/pegawai/ResetPegawaiAccountPassword";
import { UpdatePegawaiAccountRoles } from "@/core/use-cases/pegawai/UpdatePegawaiAccountRoles";
import { PrismaKesehatanDataPegawaiQuery } from "@/infrastructure/database/repositories/PrismaKesehatanDataPegawaiQuery";
import { PrismaPetaJabatanRepository } from "@/infrastructure/database/repositories/PrismaPetaJabatanRepository";
import { PrismaOpsiPegawaiQuery } from "@/infrastructure/database/repositories/PrismaOpsiPegawaiQuery";
import { PrismaPegawaiDetailQuery } from "@/infrastructure/database/repositories/PrismaPegawaiDetailQuery";
import { CreatePegawai } from "@/core/use-cases/pegawai/CreatePegawai";
import { ListPegawai } from "@/core/use-cases/pegawai/ListPegawai";
import { GetPegawai } from "@/core/use-cases/pegawai/GetPegawai";
import { UpdatePegawai } from "@/core/use-cases/pegawai/UpdatePegawai";
import { DeletePegawai } from "@/core/use-cases/pegawai/DeletePegawai";
import { OpsiSatker } from "@/core/use-cases/pegawai/OpsiSatker";
import { OpsiFormPegawai } from "@/core/use-cases/pegawai/OpsiFormPegawai";
import { GetDetailPegawai } from "@/core/use-cases/pegawai/GetDetailPegawai";
import { StatusDataKepegawaian } from "@/core/use-cases/pegawai/KesehatanDataPegawai";
import { PetaJabatan } from "@/core/use-cases/abk/PetaJabatan";

function buildRepository() {
  return new PrismaPegawaiRepository(prisma);
}

function buildOpsiQuery() {
  return new PrismaOpsiPegawaiQuery(prisma);
}

export function resolveOpsiSatkerUseCase() {
  return new OpsiSatker(buildOpsiQuery());
}

export function resolveOpsiFormPegawaiUseCase() {
  return new OpsiFormPegawai(buildOpsiQuery());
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

export function resolveGetDetailPegawaiUseCase() {
  return new GetDetailPegawai(new PrismaPegawaiDetailQuery(prisma));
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

function buildUserAccountRepository() {
  return new PrismaUserAccountRepository(prisma);
}

export function resolveCreatePegawaiAccountUseCase() {
  return new CreatePegawaiAccount(buildUserAccountRepository());
}

export function resolveTogglePegawaiAccountStatusUseCase() {
  return new TogglePegawaiAccountStatus(buildUserAccountRepository());
}

export function resolveResetPegawaiAccountPasswordUseCase() {
  return new ResetPegawaiAccountPassword(buildUserAccountRepository());
}

export function resolveUpdatePegawaiAccountRolesUseCase() {
  return new UpdatePegawaiAccountRoles(buildUserAccountRepository());
}
