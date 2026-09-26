/**
 * Modul: Composition: jabatan.ts
 * Tanggung jawab: Wiring use case katalog jabatan dengan Prisma.
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaKatalogJabatanStore } from "@/infrastructure/database/repositories/PrismaKatalogJabatanStore";
import {
  BuatJabatan,
  HapusAliasJabatan,
  ListKatalogJabatan,
  TambahAliasJabatan,
  TetapkanPenggantiJabatan,
  UbahAktifJabatan,
} from "@/core/use-cases/jabatan/KatalogJabatan";

const store = new PrismaKatalogJabatanStore(prisma);

export function resolveListKatalogJabatanUseCase() {
  return new ListKatalogJabatan(store);
}

export function resolveBuatJabatanUseCase() {
  return new BuatJabatan(store);
}

export function resolveUbahAktifJabatanUseCase() {
  return new UbahAktifJabatan(store);
}

export function resolveTambahAliasJabatanUseCase() {
  return new TambahAliasJabatan(store);
}

export function resolveHapusAliasJabatanUseCase() {
  return new HapusAliasJabatan(store);
}

export function resolveTetapkanPenggantiJabatanUseCase() {
  return new TetapkanPenggantiJabatan(store);
}
