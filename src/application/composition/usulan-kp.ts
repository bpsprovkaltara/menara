/**
 * Composition root: usulan-kenaikan-pangkat.
 * Satu-satunya tempat `new PrismaUsulanKenaikanPangkatRepository()`.
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaUsulanKenaikanPangkatRepository } from "@/infrastructure/database/repositories/PrismaUsulanKenaikanPangkatRepository";
import { PrismaUsulanKpStore } from "@/infrastructure/database/repositories/PrismaUsulanKpStore";
import { PrismaPakQuery } from "@/infrastructure/database/repositories/PrismaPakQuery";
import { BuatUsulan } from "@/core/use-cases/usulan-kp/BuatUsulan";
import { UpdateUsulan } from "@/core/use-cases/usulan-kp/UpdateUsulan";
import { UbahStatusUsulan } from "@/core/use-cases/usulan-kp/UbahStatusUsulan";
import { ListUsulan } from "@/core/use-cases/usulan-kp/ListUsulan";
import { DeleteUsulan } from "@/core/use-cases/usulan-kp/DeleteUsulan";
import { GetUsulanPageData } from "@/core/use-cases/usulan-kp/GetUsulanPageData";

function buildRepository() {
  return new PrismaUsulanKenaikanPangkatRepository(prisma);
}

function buildStore() {
  return new PrismaUsulanKpStore(prisma);
}

export function resolveUsulanKenaikanPangkatRepository() {
  return buildRepository();
}

export function resolveBuatUsulanUseCase() {
  return new BuatUsulan(buildStore(), buildRepository());
}

export function resolveUpdateUsulanUseCase() {
  return new UpdateUsulan(buildRepository(), buildStore());
}

export function resolveUbahStatusUsulanUseCase() {
  return new UbahStatusUsulan(buildStore(), buildRepository());
}

export function resolveListUsulanUseCase() {
  return new ListUsulan(buildRepository());
}

export function resolveGetUsulanPageDataUseCase() {
  return new GetUsulanPageData(new PrismaPakQuery(prisma));
}

export function resolveDeleteUsulanUseCase() {
  return new DeleteUsulan(buildRepository());
}
