/**
 * Composition root: usulan-kenaikan-pangkat.
 * Satu-satunya tempat `new PrismaUsulanKpStore()`.
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaUsulanKpStore } from "@/infrastructure/database/repositories/PrismaUsulanKpStore";
import { PrismaPakQuery } from "@/infrastructure/database/repositories/PrismaPakQuery";
import { BuatUsulan } from "@/core/use-cases/usulan-kp/BuatUsulan";
import { UpdateUsulan } from "@/core/use-cases/usulan-kp/UpdateUsulan";
import { UbahStatusUsulan } from "@/core/use-cases/usulan-kp/UbahStatusUsulan";
import { ListUsulan } from "@/core/use-cases/usulan-kp/ListUsulan";
import { DeleteUsulan } from "@/core/use-cases/usulan-kp/DeleteUsulan";
import { GetUsulan } from "@/core/use-cases/usulan-kp/GetUsulan";
import { GetUsulanPageData } from "@/core/use-cases/usulan-kp/GetUsulanPageData";

function buildStore() {
  return new PrismaUsulanKpStore(prisma);
}

export function resolveGetUsulanUseCase() {
  return new GetUsulan(buildStore());
}

export function resolveBuatUsulanUseCase() {
  return new BuatUsulan(buildStore());
}

export function resolveUpdateUsulanUseCase() {
  return new UpdateUsulan(buildStore());
}

export function resolveUbahStatusUsulanUseCase() {
  return new UbahStatusUsulan(buildStore());
}

export function resolveListUsulanUseCase() {
  return new ListUsulan(buildStore());
}

export function resolveGetUsulanPageDataUseCase() {
  return new GetUsulanPageData(new PrismaPakQuery(prisma));
}

export function resolveDeleteUsulanUseCase() {
  return new DeleteUsulan(buildStore());
}
