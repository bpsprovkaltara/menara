/**
 * Modul: Composition: dashboard.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPakQuery } from "@/infrastructure/database/repositories/PrismaPakQuery";
import { PrismaDashboardQuery } from "@/infrastructure/database/repositories/PrismaDashboardQuery";
import { RingkasanStatistikSDM } from "@/core/use-cases/dashboard/RingkasanStatistikSDM";
import { AgendaKepegawaian } from "@/core/use-cases/dashboard/AgendaKepegawaian";
import { AktivitasTerakhir } from "@/core/use-cases/dashboard/AktivitasTerakhir";
import { NotifikasiRingkasan } from "@/core/use-cases/dashboard/NotifikasiRingkasan";
import { RingkasanKenaikanPangkat } from "@/core/use-cases/pak/RingkasanKenaikanPangkat";

const ringkasanKp = new RingkasanKenaikanPangkat(new PrismaPakQuery(prisma));
const dashboardQuery = new PrismaDashboardQuery(prisma);

export function resolveRingkasanStatistikSDMUseCase() {
  return new RingkasanStatistikSDM(dashboardQuery);
}

export function resolveAgendaKepegawaianUseCase() {
  return new AgendaKepegawaian(dashboardQuery, ringkasanKp);
}

export function resolveAktivitasTerakhirUseCase() {
  return new AktivitasTerakhir(dashboardQuery);
}

export function resolveNotifikasiRingkasanUseCase() {
  return new NotifikasiRingkasan(
    dashboardQuery,
    new AgendaKepegawaian(dashboardQuery, ringkasanKp)
  );
}
