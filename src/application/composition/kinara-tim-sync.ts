/**
 * Modul: Composition: kinara-tim-sync.ts
 * Tanggung jawab: Wiring sinkronisasi tim Kinara (klien HTTP dari env + store Prisma).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaKinaraTimSyncStore } from "@/infrastructure/database/repositories/PrismaKinaraTimSyncStore";
import { buatKlienKinaraDariEnv } from "@/infrastructure/kinara/config";
import { SinkronkanSnapshotTim } from "@/core/use-cases/tim-sync/SinkronkanSnapshotTim";
import { SinkronkanPerubahanTim } from "@/core/use-cases/tim-sync/SinkronkanPerubahanTim";
import { SinkronkanTim } from "@/core/use-cases/tim-sync/SinkronkanTim";
import { BacaStatusSinkronTim } from "@/core/use-cases/tim-sync/BacaStatusSinkronTim";

const store = () => new PrismaKinaraTimSyncStore(prisma);

export const resolveSinkronkanSnapshotTimUseCase = () => new SinkronkanSnapshotTim(buatKlienKinaraDariEnv(), store());
/** Pintu masuk tunggal (tombol dan cron): snapshot awal atau changes, sesuai cursor. */
export const resolveSinkronkanTimUseCase = () => {
  const client = buatKlienKinaraDariEnv();
  return new SinkronkanTim(new SinkronkanSnapshotTim(client, store()), new SinkronkanPerubahanTim(client, store()), store());
};
export const resolveBacaStatusSinkronTimUseCase = () =>
  new BacaStatusSinkronTim(store(), buatKlienKinaraDariEnv() !== null);
