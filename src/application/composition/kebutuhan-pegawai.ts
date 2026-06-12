/**
 * Modul: Composition: kebutuhan-pegawai.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaKebutuhanPegawaiRepository } from "@/infrastructure/database/repositories/PrismaKebutuhanPegawaiRepository";
import { PrismaFormasiJabatanRepository } from "@/infrastructure/database/repositories/PrismaFormasiJabatanRepository";
import { ListKebutuhanPegawai } from "@/core/use-cases/kebutuhan-pegawai/ListKebutuhanPegawai";
import { SetKebutuhanTahunan } from "@/core/use-cases/kebutuhan-pegawai/SetKebutuhanTahunan";

function buildRepository() {
  return new PrismaKebutuhanPegawaiRepository(prisma);
}

export function resolveListKebutuhanPegawaiUseCase() {
  return new ListKebutuhanPegawai(buildRepository());
}

export function resolveSetKebutuhanTahunanUseCase() {
  return new SetKebutuhanTahunan(buildRepository(), new PrismaFormasiJabatanRepository(prisma));
}
