/**
 * Modul: Composition: saya.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaDataSayaPageQuery } from "@/infrastructure/database/repositories/PrismaDataSayaPageQuery";
import { PrismaPakQuery } from "@/infrastructure/database/repositories/PrismaPakQuery";
import { HitungProyeksiPAK } from "@/core/use-cases/pak/HitungProyeksiPAK";
import { GetDataSaya } from "@/core/use-cases/saya/GetDataSaya";

export function resolveGetDataSayaUseCase() {
  return new GetDataSaya(
    new PrismaDataSayaPageQuery(prisma),
    new HitungProyeksiPAK(new PrismaPakQuery(prisma))
  );
}
