/**
 * Modul: Composition: abk.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaAbkQuery } from "@/infrastructure/database/repositories/PrismaAbkQuery";
import { RekapSelisih } from "@/core/use-cases/abk/RekapSelisih";
import { RekomendasiPenugasan } from "@/core/use-cases/abk/RekomendasiPenugasan";
import { PetaJabatan } from "@/core/use-cases/abk/PetaJabatan";
import { ProyeksiPerencanaan } from "@/core/use-cases/abk/ProyeksiPerencanaan";
import { SaranPromosi } from "@/core/use-cases/abk/SaranPromosi";
import { HitungSkenarioProyeksi } from "@/core/use-cases/skenario-proyeksi/HitungSkenarioProyeksi";
import { PrismaSkenarioProyeksiQuery } from "@/infrastructure/database/repositories/PrismaSkenarioProyeksiQuery";
import { PrismaPetaJabatanRepository } from "@/infrastructure/database/repositories/PrismaPetaJabatanRepository";
import { PrismaRencanaPenugasanRepository } from "@/infrastructure/database/repositories/PrismaRencanaPenugasanRepository";
import { PrismaPeriodePerencanaanRepository } from "@/infrastructure/database/repositories/PrismaPeriodePerencanaanRepository";
import abkFixture from "../../../prisma/seed-data/kepka-182-abk.json";

const KNOWN_CONFLICT_NIPS = new Set(
  (
    abkFixture as unknown as {
      conflicts?: Array<{ nip: string }>;
    }
  ).conflicts?.map((row) => row.nip) ?? []
);

const abkQuery = new PrismaAbkQuery(prisma);

export function resolveRekapSelisihUseCase() {
  return new RekapSelisih(abkQuery, () => new Date(), KNOWN_CONFLICT_NIPS);
}

export function resolveRekomendasiPenugasanUseCase() {
  return new RekomendasiPenugasan(abkQuery);
}

export function resolvePetaJabatanUseCase() {
  return new PetaJabatan(new PrismaPetaJabatanRepository(prisma));
}

export function resolveProyeksiPerencanaanUseCase() {
  return new ProyeksiPerencanaan(
    new PrismaPetaJabatanRepository(prisma),
    new PrismaRencanaPenugasanRepository(prisma),
    new PrismaPeriodePerencanaanRepository(prisma)
  );
}

export function resolveSaranPromosiUseCase() {
  return new SaranPromosi(
    abkQuery,
    new HitungSkenarioProyeksi(new PrismaSkenarioProyeksiQuery(prisma))
  );
}
