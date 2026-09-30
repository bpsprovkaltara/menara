/**
 * Modul: Composition: layanan.ts
 * Tanggung jawab: Wiring use case gerbang layanan kepegawaian.
 */

import { NilaiGerbangLayanan } from "@/core/use-cases/layanan/NilaiGerbangLayanan";
import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaGerbangLayananQuery } from "@/infrastructure/database/repositories/PrismaGerbangLayananQuery";

export function resolveNilaiGerbangLayananUseCase(): NilaiGerbangLayanan {
  return new NilaiGerbangLayanan(new PrismaGerbangLayananQuery(prisma));
}
