/**
 * Modul: Composition: dashboard.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { RingkasanStatistikSDM } from "@/core/use-cases/dashboard/RingkasanStatistikSDM";
import { AgendaKepegawaian } from "@/core/use-cases/dashboard/AgendaKepegawaian";
import { AktivitasTerakhir } from "@/core/use-cases/dashboard/AktivitasTerakhir";

export function resolveRingkasanStatistikSDMUseCase() {
  return new RingkasanStatistikSDM(prisma);
}

export function resolveAgendaKepegawaianUseCase() {
  return new AgendaKepegawaian(prisma);
}

export function resolveAktivitasTerakhirUseCase() {
  return new AktivitasTerakhir(prisma);
}
