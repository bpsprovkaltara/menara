/**
 * Modul: Composition: petugas-layanan.ts
 * Tanggung jawab: Wiring use case + store daftar petugas layanan.
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPetugasLayananStore } from "@/infrastructure/database/repositories/PrismaPetugasLayananStore";
import { TetapkanPetugasLayanan } from "@/core/use-cases/layanan/TetapkanPetugasLayanan";
import { AkhiriPetugasLayanan } from "@/core/use-cases/layanan/AkhiriPetugasLayanan";
import { DaftarPetugasLayanan } from "@/core/use-cases/layanan/DaftarPetugasLayanan";
import { OpsiPetugasLayanan } from "@/core/use-cases/layanan/OpsiPetugasLayanan";

const store = () => new PrismaPetugasLayananStore(prisma);

export const resolveTetapkanPetugasLayananUseCase = () => new TetapkanPetugasLayanan(store());
export const resolveAkhiriPetugasLayananUseCase = () => new AkhiriPetugasLayanan(store());
export const resolveDaftarPetugasLayananUseCase = () => new DaftarPetugasLayanan(store());
export const resolveOpsiPetugasLayananUseCase = () => new OpsiPetugasLayanan(store());
