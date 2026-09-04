/**
 * Modul: Composition: dashboard.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPakQuery } from "@/infrastructure/database/repositories/PrismaPakQuery";
import { RingkasanStatistikSDM } from "@/core/use-cases/dashboard/RingkasanStatistikSDM";
import { AgendaKepegawaian } from "@/core/use-cases/dashboard/AgendaKepegawaian";
import { AktivitasTerakhir } from "@/core/use-cases/dashboard/AktivitasTerakhir";
import { NotifikasiRingkasan } from "@/core/use-cases/dashboard/NotifikasiRingkasan";
import { RingkasanKenaikanPangkat } from "@/core/use-cases/pak/RingkasanKenaikanPangkat";

const ringkasanKp = new RingkasanKenaikanPangkat(new PrismaPakQuery(prisma));

export function resolveRingkasanStatistikSDMUseCase() {
  return new RingkasanStatistikSDM(prisma);
}

export function resolveAgendaKepegawaianUseCase() {
  return new AgendaKepegawaian(prisma, ringkasanKp);
}

export function resolveAktivitasTerakhirUseCase() {
  return new AktivitasTerakhir(prisma);
}

export function resolveNotifikasiRingkasanUseCase() {
  return new NotifikasiRingkasan(prisma, new AgendaKepegawaian(prisma, ringkasanKp));
}
