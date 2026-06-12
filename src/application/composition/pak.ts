/**
 * Modul: Composition: pak.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { HitungProyeksiPAK } from "@/core/use-cases/pak/HitungProyeksiPAK";
import { DaftarKenaikanPangkat } from "@/core/use-cases/pak/DaftarKenaikanPangkat";

export function resolveHitungProyeksiPAKUseCase() {
  return new HitungProyeksiPAK(prisma);
}

export function resolveDaftarKenaikanPangkatUseCase() {
  return new DaftarKenaikanPangkat(prisma);
}
