import { AppRole } from "@/generated/prisma/enums";
import type { IUserAccountRepository } from "@/core/repositories/IUserAccountRepository";
import type { DomainError } from "@/core/errors/domain-error";
import {
  AuthenticationError,
  AuthorizationError,
} from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { defaultActiveRole, normalizeOwnedRoles } from "@/shared/lib/roles";

/** Pindah profil aktif milik sendiri — hanya ke role yang memang dimiliki. */
export class SwitchActiveRole {
  constructor(private readonly repository: IUserAccountRepository) {}

  async execute(input: {
    userId: string;
    requestedRole: AppRole;
  }): Promise<Result<{ activeRole: AppRole }, DomainError>> {
    const user = await this.repository.findUserAccount(input.userId);
    if (!user || !user.isActive) return err(new AuthenticationError());
    const roles = normalizeOwnedRoles(user.roles, user.pegawaiId != null);
    if (!roles.includes(input.requestedRole)) {
      return err(new AuthorizationError());
    }
    const activeRole = defaultActiveRole(roles, input.requestedRole);
    await this.repository.switchActiveRole({
      userId: user.id,
      activeRole,
      actorId: user.id,
    });
    return ok({ activeRole });
  }
}
