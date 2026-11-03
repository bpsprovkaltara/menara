/**
 * Modul: Composition: auth.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaUserAccountRepository } from "@/infrastructure/database/repositories/PrismaUserAccountRepository";
import { SwitchActiveRole } from "@/core/use-cases/auth/SwitchActiveRole";
import type { PasswordHasher } from "@/core/ports/PasswordHasher";
import { BunPasswordHasher } from "@/infrastructure/auth/BunPasswordHasher";

export function resolveSwitchActiveRoleUseCase() {
  return new SwitchActiveRole(new PrismaUserAccountRepository(prisma));
}

export function resolvePasswordHasher(): PasswordHasher {
  return new BunPasswordHasher();
}
