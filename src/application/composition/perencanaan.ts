/**
 * Composition root halaman /perencanaan/* — memasangkan use case page-data
 * dengan PrismaPerencanaanPageQuery dan dependensi repo terkait.
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPerencanaanPageQuery } from "@/infrastructure/database/repositories/PrismaPerencanaanPageQuery";
import { PrismaOpsiPegawaiQuery } from "@/infrastructure/database/repositories/PrismaOpsiPegawaiQuery";
import { PrismaRencanaPenugasanRepository } from "@/infrastructure/database/repositories/PrismaRencanaPenugasanRepository";
import { GetFormasiDetailPageData } from "@/core/use-cases/perencanaan/GetFormasiDetailPageData";
import { GetKebutuhanFormData } from "@/core/use-cases/perencanaan/GetKebutuhanFormData";
import { GetPenugasanFormData } from "@/core/use-cases/perencanaan/GetPenugasanFormData";
import { GetRencanaPeriodePageData } from "@/core/use-cases/perencanaan/GetRencanaPeriodePageData";

const query = new PrismaPerencanaanPageQuery(prisma);

export function resolveGetFormasiDetailPageDataUseCase() {
  return new GetFormasiDetailPageData(query);
}

export function resolveGetKebutuhanFormDataUseCase() {
  return new GetKebutuhanFormData(query);
}

export function resolveGetPenugasanFormDataUseCase() {
  return new GetPenugasanFormData(query);
}

export function resolveGetRencanaPeriodePageDataUseCase() {
  return new GetRencanaPeriodePageData(
    query,
    new PrismaOpsiPegawaiQuery(prisma),
    new PrismaRencanaPenugasanRepository(prisma)
  );
}
