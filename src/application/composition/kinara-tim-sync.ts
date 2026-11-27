/**
 * Modul: Composition: kinara-tim-sync.ts
 * Tanggung jawab: Wiring sinkronisasi tim Kinara (klien HTTP dari env + store Prisma).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaKinaraTimSyncStore } from "@/infrastructure/database/repositories/PrismaKinaraTimSyncStore";
import { buatKlienKinaraDariEnv } from "@/infrastructure/kinara/config";
import { SinkronkanSnapshotTim } from "@/core/use-cases/tim-sync/SinkronkanSnapshotTim";
import { BacaStatusSinkronTim } from "@/core/use-cases/tim-sync/BacaStatusSinkronTim";

const store = () => new PrismaKinaraTimSyncStore(prisma);

export const resolveSinkronkanSnapshotTimUseCase = () => new SinkronkanSnapshotTim(buatKlienKinaraDariEnv(), store());
export const resolveBacaStatusSinkronTimUseCase = () =>
  new BacaStatusSinkronTim(store(), buatKlienKinaraDariEnv() !== null);
