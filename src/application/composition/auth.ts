/**
 * Modul: Composition: auth.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaUserAccountRepository } from "@/infrastructure/database/repositories/PrismaUserAccountRepository";
import { SwitchActiveRole } from "@/core/use-cases/auth/SwitchActiveRole";

export function resolveSwitchActiveRoleUseCase() {
  return new SwitchActiveRole(new PrismaUserAccountRepository(prisma));
}
