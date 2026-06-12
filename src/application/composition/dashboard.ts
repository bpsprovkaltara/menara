/**
 * Modul: Composition: dashboard.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { RingkasanStatistikSDM } from "@/core/use-cases/dashboard/RingkasanStatistikSDM";

export function resolveRingkasanStatistikSDMUseCase() {
  return new RingkasanStatistikSDM(prisma);
}
