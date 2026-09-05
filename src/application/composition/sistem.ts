/**
 * Modul: Composition: sistem.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaSistemPageQuery } from "@/infrastructure/database/repositories/PrismaSistemPageQuery";
import { GetLogAuditPage } from "@/core/use-cases/sistem/GetLogAuditPage";
import { ListPengguna } from "@/core/use-cases/sistem/ListPengguna";

function buildPageQuery() {
  return new PrismaSistemPageQuery(prisma);
}

export function resolveGetLogAuditPageUseCase() {
  return new GetLogAuditPage(buildPageQuery());
}

export function resolveListPenggunaUseCase() {
  return new ListPengguna(buildPageQuery());
}
