/**
 * Composition root: usulan-kenaikan-pangkat.
 * Satu-satunya tempat `new PrismaUsulanKenaikanPangkatRepository()`.
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaUsulanKenaikanPangkatRepository } from "@/infrastructure/database/repositories/PrismaUsulanKenaikanPangkatRepository";
import { BuatUsulan } from "@/core/use-cases/usulan-kp/BuatUsulan";
import { UpdateUsulan } from "@/core/use-cases/usulan-kp/UpdateUsulan";
import { UbahStatusUsulan } from "@/core/use-cases/usulan-kp/UbahStatusUsulan";
import { ListUsulan } from "@/core/use-cases/usulan-kp/ListUsulan";
import { DeleteUsulan } from "@/core/use-cases/usulan-kp/DeleteUsulan";

function buildRepository() {
  return new PrismaUsulanKenaikanPangkatRepository(prisma);
}

export function resolveUsulanKenaikanPangkatRepository() {
  return buildRepository();
}

export function resolveBuatUsulanUseCase() {
  return new BuatUsulan(prisma, buildRepository());
}

export function resolveUpdateUsulanUseCase() {
  return new UpdateUsulan(buildRepository(), prisma);
}

export function resolveUbahStatusUsulanUseCase() {
  return new UbahStatusUsulan(prisma, buildRepository());
}

export function resolveListUsulanUseCase() {
  return new ListUsulan(buildRepository());
}

export function resolveDeleteUsulanUseCase() {
  return new DeleteUsulan(buildRepository());
}
