/**
 * Modul: Composition: tim-kerja.ts
 * Tanggung jawab: Wiring use case + repository (composition root). Use case
 * keanggotaan yang bertransaksi menerima port IKeanggotaanTimStore; use case
 * CRUD fungsi/tim menerima repo saja. GetTimKerja dan TambahkanAnggotaTim
 * memuat graf unit lewat `findMany` (tanpa paginasi `findAll`).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaFungsiTimRepository } from "@/infrastructure/database/repositories/PrismaFungsiTimRepository";
import { PrismaTimKerjaRepository } from "@/infrastructure/database/repositories/PrismaTimKerjaRepository";
import { PrismaKeanggotaanTimRepository } from "@/infrastructure/database/repositories/PrismaKeanggotaanTimRepository";
import { PrismaKeanggotaanTimStore } from "@/infrastructure/database/repositories/PrismaKeanggotaanTimStore";
import { PrismaJabatanPenugasanRepository } from "@/infrastructure/database/repositories/PrismaJabatanPenugasanRepository";
import { PrismaPegawaiRepository } from "@/infrastructure/database/repositories/PrismaPegawaiRepository";
import { ListFungsiTim } from "@/core/use-cases/tim-kerja/ListFungsiTim";
import { CreateFungsiTim } from "@/core/use-cases/tim-kerja/CreateFungsiTim";
import { UpdateFungsiTim } from "@/core/use-cases/tim-kerja/UpdateFungsiTim";
import { DeleteFungsiTim } from "@/core/use-cases/tim-kerja/DeleteFungsiTim";
import { ListTimKerja } from "@/core/use-cases/tim-kerja/ListTimKerja";
import { GetTimKerja } from "@/core/use-cases/tim-kerja/GetTimKerja";
import { CreateTimKerja } from "@/core/use-cases/tim-kerja/CreateTimKerja";
import { UpdateTimKerja } from "@/core/use-cases/tim-kerja/UpdateTimKerja";
import { DeleteTimKerja } from "@/core/use-cases/tim-kerja/DeleteTimKerja";
import { TambahkanAnggotaTim } from "@/core/use-cases/tim-kerja/TambahkanAnggotaTim";
import { KeluarkanPegawaiDariTim } from "@/core/use-cases/tim-kerja/KeluarkanPegawaiDariTim";
import { UbahJabatanPenugasanAnggota } from "@/core/use-cases/tim-kerja/UbahJabatanPenugasanAnggota";
import { ListRiwayatTimPegawai } from "@/core/use-cases/tim-kerja/ListRiwayatTimPegawai";
import { ListRiwayatTimKerja } from "@/core/use-cases/tim-kerja/ListRiwayatTimKerja";
import { OpsiAnggotaTim } from "@/core/use-cases/tim-kerja/OpsiAnggotaTim";
import { PrismaOpsiPegawaiQuery } from "@/infrastructure/database/repositories/PrismaOpsiPegawaiQuery";

function buildFungsiTimRepository() {
  return new PrismaFungsiTimRepository(prisma);
}
function buildTimKerjaRepository() {
  return new PrismaTimKerjaRepository(prisma);
}
function buildKeanggotaanTimRepository() {
  return new PrismaKeanggotaanTimRepository(prisma);
}
function buildKeanggotaanTimStore() {
  return new PrismaKeanggotaanTimStore(prisma);
}
function buildJabatanPenugasanRepository() {
  return new PrismaJabatanPenugasanRepository(prisma);
}

/** Graf unit non-deleted tanpa paginasi — dipakai GetTimKerja & TambahkanAnggotaTim. */
const loadUnitSatkerGraph = () =>
  prisma.unitKerja.findMany({
    where: { deletedAt: null },
    select: { id: true, parentId: true, jenisSatker: true },
  });

// Fungsi tim
export function resolveListFungsiTimUseCase() {
  return new ListFungsiTim(buildFungsiTimRepository());
}
export function resolveCreateFungsiTimUseCase() {
  return new CreateFungsiTim(buildFungsiTimRepository());
}
export function resolveUpdateFungsiTimUseCase() {
  return new UpdateFungsiTim(buildFungsiTimRepository());
}
export function resolveDeleteFungsiTimUseCase() {
  return new DeleteFungsiTim(buildFungsiTimRepository());
}

// Tim kerja
export function resolveListTimKerjaUseCase() {
  return new ListTimKerja(buildTimKerjaRepository());
}
export function resolveGetTimKerjaUseCase() {
  return new GetTimKerja(
    buildTimKerjaRepository(),
    buildKeanggotaanTimRepository(),
    new PrismaPegawaiRepository(prisma),
    loadUnitSatkerGraph,
  );
}
export function resolveCreateTimKerjaUseCase() {
  return new CreateTimKerja(
    buildTimKerjaRepository(),
    buildFungsiTimRepository(),
    buildJabatanPenugasanRepository(),
  );
}
export function resolveUpdateTimKerjaUseCase() {
  return new UpdateTimKerja(
    buildTimKerjaRepository(),
    buildJabatanPenugasanRepository(),
  );
}
export function resolveDeleteTimKerjaUseCase() {
  return new DeleteTimKerja(buildTimKerjaRepository());
}

// Keanggotaan
export function resolveTambahkanAnggotaTimUseCase() {
  return new TambahkanAnggotaTim(
    buildKeanggotaanTimStore(),
    loadUnitSatkerGraph,
    buildKeanggotaanTimRepository(),
  );
}
export function resolveKeluarkanPegawaiDariTimUseCase() {
  return new KeluarkanPegawaiDariTim(buildKeanggotaanTimStore());
}
export function resolveUbahJabatanPenugasanAnggotaUseCase() {
  return new UbahJabatanPenugasanAnggota(
    buildKeanggotaanTimStore(),
    buildKeanggotaanTimRepository(),
  );
}
export function resolveListRiwayatTimPegawaiUseCase() {
  return new ListRiwayatTimPegawai(
    buildKeanggotaanTimRepository(),
    new PrismaPegawaiRepository(prisma),
  );
}
export function resolveListRiwayatTimKerjaUseCase() {
  return new ListRiwayatTimKerja(buildKeanggotaanTimRepository());
}
export function resolveOpsiAnggotaTimUseCase() {
  return new OpsiAnggotaTim(new PrismaOpsiPegawaiQuery(prisma));
}
