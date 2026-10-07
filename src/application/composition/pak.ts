/**
 * Modul: Composition: pak.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPakQuery } from "@/infrastructure/database/repositories/PrismaPakQuery";
import { PrismaSkenarioProyeksiRepository } from "@/infrastructure/database/repositories/PrismaSkenarioProyeksiRepository";
import { HitungProyeksiPAK } from "@/core/use-cases/pak/HitungProyeksiPAK";
import { DaftarKenaikanPangkat } from "@/core/use-cases/pak/DaftarKenaikanPangkat";
import { RingkasanKenaikanPangkat } from "@/core/use-cases/pak/RingkasanKenaikanPangkat";
import { ProfilKenaikanPangkat } from "@/core/use-cases/pak/ProfilKenaikanPangkat";
import { GetPakPegawaiPageData } from "@/core/use-cases/pak/GetPakPegawaiPageData";
import { GetSimulasiSkenarioData } from "@/core/use-cases/pak/GetSimulasiSkenarioData";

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
  return new ProfilKenaikanPangkat(pakQuery, resolveHitungProyeksiPAKUseCase());
}

export function resolveGetPakPegawaiPageDataUseCase() {
  return new GetPakPegawaiPageData(pakQuery);
}

export function resolveGetSimulasiSkenarioDataUseCase() {
  return new GetSimulasiSkenarioData(
    pakQuery,
    new PrismaSkenarioProyeksiRepository(prisma)
  );
}
