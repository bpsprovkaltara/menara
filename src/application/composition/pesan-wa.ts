/**
 * Modul: Composition: pesan-wa.ts
 * Tanggung jawab: Wiring WhatsApp tiket layanan (klien new-reminder dari env + store Prisma).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPesanWaStore } from "@/infrastructure/database/repositories/PrismaPesanWaStore";
import { bacaKonfigurasiNewReminder, buatPengirimNotifikasiDariEnv } from "@/infrastructure/new-reminder/config";
import { CatatHasilPesanWa } from "@/core/use-cases/pesan-wa/CatatHasilPesanWa";
import { DaftarPesanWaGagal } from "@/core/use-cases/pesan-wa/DaftarPesanWaGagal";
import { KirimPesanWa } from "@/core/use-cases/pesan-wa/KirimPesanWa";

const store = () => new PrismaPesanWaStore(prisma);

export const resolveKirimPesanWaUseCase = () => new KirimPesanWa(buatPengirimNotifikasiDariEnv(), store());
export const resolveCatatHasilPesanWaUseCase = () => new CatatHasilPesanWa(store());
export const resolveDaftarPesanWaGagalUseCase = () =>
  new DaftarPesanWaGagal(store(), bacaKonfigurasiNewReminder() !== null);
