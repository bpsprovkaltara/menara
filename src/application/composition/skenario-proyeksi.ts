/**
 * Composition root: skenario-proyeksi.
 * Satu-satunya tempat `new PrismaXxxRepository()` untuk modul ini.
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaSkenarioProyeksiRepository } from "@/infrastructure/database/repositories/PrismaSkenarioProyeksiRepository";
import { PrismaSkenarioProyeksiQuery } from "@/infrastructure/database/repositories/PrismaSkenarioProyeksiQuery";
import { HitungSkenarioProyeksi } from "@/core/use-cases/skenario-proyeksi/HitungSkenarioProyeksi";
import { SaveSkenarioProyeksi } from "@/core/use-cases/skenario-proyeksi/SaveSkenarioProyeksi";
import { ListSkenarioProyeksi } from "@/core/use-cases/skenario-proyeksi/ListSkenarioProyeksi";
import { DeleteSkenarioProyeksi } from "@/core/use-cases/skenario-proyeksi/DeleteSkenarioProyeksi";

function buildRepository() {
  return new PrismaSkenarioProyeksiRepository(prisma);
}

function buildQuery() {
  return new PrismaSkenarioProyeksiQuery(prisma);
}

/** Komposisi root: boleh dipakai di route ketika butuh akses langsung ke repo. */
export function resolveSkenarioProyeksiRepository() {
  return buildRepository();
}

export function resolveHitungSkenarioProyeksiUseCase() {
  return new HitungSkenarioProyeksi(buildQuery());
}

export function resolveSaveSkenarioProyeksiUseCase() {
  return new SaveSkenarioProyeksi(buildRepository(), buildQuery());
}

export function resolveListSkenarioProyeksiUseCase() {
  return new ListSkenarioProyeksi(buildRepository());
}

export function resolveDeleteSkenarioProyeksiUseCase() {
  return new DeleteSkenarioProyeksi(buildRepository());
}
