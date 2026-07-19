/**
 * Modul: Composition: pak.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { HitungProyeksiPAK } from "@/core/use-cases/pak/HitungProyeksiPAK";
import { DaftarKenaikanPangkat } from "@/core/use-cases/pak/DaftarKenaikanPangkat";
import { RingkasanKenaikanPangkat } from "@/core/use-cases/pak/RingkasanKenaikanPangkat";
import { ProfilKenaikanPangkat } from "@/core/use-cases/pak/ProfilKenaikanPangkat";

export function resolveHitungProyeksiPAKUseCase() {
  return new HitungProyeksiPAK(prisma);
}

export function resolveDaftarKenaikanPangkatUseCase() {
  return new DaftarKenaikanPangkat(prisma);
}

export function resolveRingkasanKenaikanPangkatUseCase() {
  return new RingkasanKenaikanPangkat(prisma);
}

export function resolveProfilKenaikanPangkatUseCase() {
  return new ProfilKenaikanPangkat(prisma);
}
