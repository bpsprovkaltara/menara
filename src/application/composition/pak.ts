/**
 * Modul: Composition: pak.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPakQuery } from "@/infrastructure/database/repositories/PrismaPakQuery";
import { HitungProyeksiPAK } from "@/core/use-cases/pak/HitungProyeksiPAK";
import { DaftarKenaikanPangkat } from "@/core/use-cases/pak/DaftarKenaikanPangkat";
import { RingkasanKenaikanPangkat } from "@/core/use-cases/pak/RingkasanKenaikanPangkat";
import { ProfilKenaikanPangkat } from "@/core/use-cases/pak/ProfilKenaikanPangkat";

const pakQuery = new PrismaPakQuery(prisma);

export function resolveHitungProyeksiPAKUseCase() {
  return new HitungProyeksiPAK(pakQuery);
}

export function resolveDaftarKenaikanPangkatUseCase() {
  return new DaftarKenaikanPangkat(pakQuery);
}

export function resolveRingkasanKenaikanPangkatUseCase() {
  return new RingkasanKenaikanPangkat(pakQuery);
}

export function resolveProfilKenaikanPangkatUseCase() {
  return new ProfilKenaikanPangkat(pakQuery, new HitungProyeksiPAK(pakQuery));
}
