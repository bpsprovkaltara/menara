/** Wiring riwayat tim pegawai dari salinan baca Kinara. */
import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaRiwayatTimQuery } from "@/infrastructure/database/repositories/PrismaRiwayatTimQuery";
import { BacaRiwayatTimPegawai } from "@/core/use-cases/tim-sync/BacaRiwayatTimPegawai";

export const resolveBacaRiwayatTimPegawaiUseCase = () => new BacaRiwayatTimPegawai(new PrismaRiwayatTimQuery(prisma));
