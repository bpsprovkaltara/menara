import { AppRole } from "@/generated/prisma/enums";
import type { IUserAccountRepository } from "@/core/repositories/IUserAccountRepository";
import type { DomainError } from "@/core/errors/domain-error";
import {
  AuthorizationError,
  NotFoundError,
} from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { canManageRole } from "@/shared/lib/roles";

/** Reset password akun pegawai + audit log, satu transaksi. */
export class ResetPegawaiAccountPassword {
  constructor(private readonly repository: IUserAccountRepository) {}

  async execute(input: {
    userId: string;
    pegawaiId: string;
    passwordHash: string;
    actorRole: AppRole;
    actorId: string;
  }): Promise<Result<void, DomainError>> {
    const user = await this.repository.findUserAccount(
      input.userId,
      input.pegawaiId
    );
    if (!user) return err(new NotFoundError("Akun tidak ditemukan."));
    if (
      input.actorRole !== AppRole.SUPER_ADMIN &&
      (!canManageRole(input.actorRole, user.activeRole) ||
        user.roles.some((role) => !canManageRole(input.actorRole, role)))
    ) {
      return err(new AuthorizationError());
    }
    await this.repository.resetUserPassword({
      userId: user.id,
      passwordHash: input.passwordHash,
      actorId: input.actorId,
    });
    return ok(undefined);
  }
}
