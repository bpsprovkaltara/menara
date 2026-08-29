/**
 * Modul: Composition: jabatan.ts
 * Tanggung jawab: Wiring use case katalog jabatan dengan Prisma.
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import {
  BuatJabatan,
  HapusAliasJabatan,
  ListKatalogJabatan,
  TambahAliasJabatan,
  UbahAktifJabatan,
} from "@/core/use-cases/jabatan/KatalogJabatan";

export function resolveListKatalogJabatanUseCase() {
  return new ListKatalogJabatan(prisma);
}

export function resolveBuatJabatanUseCase() {
  return new BuatJabatan(prisma);
}

export function resolveUbahAktifJabatanUseCase() {
  return new UbahAktifJabatan(prisma);
}

export function resolveTambahAliasJabatanUseCase() {
  return new TambahAliasJabatan(prisma);
}

export function resolveHapusAliasJabatanUseCase() {
  return new HapusAliasJabatan(prisma);
}
