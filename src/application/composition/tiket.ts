/**
 * Modul: Composition: tiket.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root)
 *   untuk modul Tiket (Tanya Jawab, Pengajuan Nomor Surat, SAPA SDM).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaTiketRepository } from "@/infrastructure/database/repositories/PrismaTiketRepository";
import { PrismaTiketPesanRepository } from "@/infrastructure/database/repositories/PrismaTiketPesanRepository";
import { PrismaPengelolaSapaSdmRepository } from "@/infrastructure/database/repositories/PrismaPengelolaSapaSdmRepository";
import { CreateTiket } from "@/core/use-cases/tiket/CreateTiket";
import { ListTiket } from "@/core/use-cases/tiket/ListTiket";
import { GetTiket } from "@/core/use-cases/tiket/GetTiket";
import { ReplyTiket } from "@/core/use-cases/tiket/ReplyTiket";
import { UpdateStatusTiket } from "@/core/use-cases/tiket/UpdateStatusTiket";
import {
  ListPengelolaSapaSdm,
  SetPengelolaSapaSdm,
} from "@/core/use-cases/tiket/PengelolaSapaSdm";

function buildTiketRepository() {
  return new PrismaTiketRepository(prisma);
}

function buildTiketPesanRepository() {
  return new PrismaTiketPesanRepository(prisma);
}

function buildPengelolaSapaSdmRepository() {
  return new PrismaPengelolaSapaSdmRepository(prisma);
}

export function resolveCreateTiketUseCase() {
  return new CreateTiket(buildTiketRepository());
}

export function resolveListTiketUseCase() {
  return new ListTiket(buildTiketRepository(), buildPengelolaSapaSdmRepository());
}

export function resolveGetTiketUseCase() {
  return new GetTiket(
    buildTiketRepository(),
    buildTiketPesanRepository(),
    buildPengelolaSapaSdmRepository()
  );
}

export function resolveReplyTiketUseCase() {
  return new ReplyTiket(buildTiketRepository(), buildTiketPesanRepository());
}

export function resolveUpdateStatusTiketUseCase() {
  return new UpdateStatusTiket(buildTiketRepository());
}

export function resolveListPengelolaSapaSdmUseCase() {
  return new ListPengelolaSapaSdm(buildPengelolaSapaSdmRepository());
}

export function resolveSetPengelolaSapaSdmUseCase() {
  return new SetPengelolaSapaSdm(buildPengelolaSapaSdmRepository());
}
