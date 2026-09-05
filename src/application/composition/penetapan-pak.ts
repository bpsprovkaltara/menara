/**
 * Modul: Composition: penetapan-pak.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPenetapanPakRepository } from "@/infrastructure/database/repositories/PrismaPenetapanPakRepository";
import { CreatePenetapanPak } from "@/core/use-cases/penetapan-pak/CreatePenetapanPak";
import { ListPenetapanPak } from "@/core/use-cases/penetapan-pak/ListPenetapanPak";
import { GetPenetapanPak } from "@/core/use-cases/penetapan-pak/GetPenetapanPak";
import { UpdatePenetapanPak } from "@/core/use-cases/penetapan-pak/UpdatePenetapanPak";
import { DeletePenetapanPak } from "@/core/use-cases/penetapan-pak/DeletePenetapanPak";
import { ListPegawaiIdsDenganPenetapanPak } from "@/core/use-cases/pak/ListPegawaiIdsDenganPenetapanPak";

function buildRepository() {
  return new PrismaPenetapanPakRepository(prisma);
}

export function resolveListPegawaiIdsDenganPenetapanPakUseCase() {
  return new ListPegawaiIdsDenganPenetapanPak(buildRepository());
}

export function resolveCreatePenetapanPakUseCase() {
  return new CreatePenetapanPak(buildRepository());
}

export function resolveListPenetapanPakUseCase() {
  return new ListPenetapanPak(buildRepository());
}

export function resolveGetPenetapanPakUseCase() {
  return new GetPenetapanPak(buildRepository());
}

export function resolveUpdatePenetapanPakUseCase() {
  return new UpdatePenetapanPak(buildRepository());
}

export function resolveDeletePenetapanPakUseCase() {
  return new DeletePenetapanPak(buildRepository());
}
