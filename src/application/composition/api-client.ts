/**
 * Modul: Composition: api-client.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { CreateApiClient } from "@/core/use-cases/api-client/CreateApiClient";
import { ListApiClients } from "@/core/use-cases/api-client/ListApiClients";
import { RevokeApiClient } from "@/core/use-cases/api-client/RevokeApiClient";
import { RotateApiClientKey } from "@/core/use-cases/api-client/RotateApiClientKey";
import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaApiClientRepository } from "@/infrastructure/database/repositories/PrismaApiClientRepository";

function buildRepository() {
  return new PrismaApiClientRepository(prisma);
}

export function resolveCreateApiClientUseCase() {
  return new CreateApiClient(buildRepository());
}

export function resolveListApiClientsUseCase() {
  return new ListApiClients(buildRepository());
}

export function resolveRevokeApiClientUseCase() {
  return new RevokeApiClient(buildRepository());
}

export function resolveRotateApiClientKeyUseCase() {
  return new RotateApiClientKey(buildRepository());
}
