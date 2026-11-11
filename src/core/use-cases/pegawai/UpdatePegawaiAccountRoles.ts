import { AppRole } from "@/generated/prisma/enums";
import type { IUserAccountRepository } from "@/core/repositories/IUserAccountRepository";
import type { DomainError } from "@/core/errors/domain-error";
import {
  AuthorizationError,
  NotFoundError,
} from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { canManageRole, defaultActiveRole } from "@/shared/lib/roles";

export interface UpdateAccountRolesResult {
  /**
   * true bila role KEPALA baru saja diberikan tetapi pegawai belum
   * ditetapkan sebagai kepala satker mana pun — peringatan lunak untuk UI.
   */
  needsKepalaCouplingWarning: boolean;
}

/** Ganti seluruh peran akun pegawai + audit log, satu transaksi. */
export class UpdatePegawaiAccountRoles {
  constructor(private readonly repository: IUserAccountRepository) {}

  async execute(input: {
    userId: string;
    pegawaiId: string;
    roles: AppRole[];
    actorRole: AppRole;
    actorId: string;
  }): Promise<Result<UpdateAccountRolesResult, DomainError>> {
    const user = await this.repository.findUserAccount(
      input.userId,
      input.pegawaiId
    );
    if (!user) return err(new NotFoundError("Akun tidak ditemukan."));
    if (
      input.actorRole !== AppRole.SUPER_ADMIN &&
      (user.roles.some((role) => !canManageRole(input.actorRole, role)) ||
        input.roles.some((role) => !canManageRole(input.actorRole, role)))
    ) {
      return err(new AuthorizationError());
    }
    const activeRole = defaultActiveRole(input.roles, user.activeRole);
    await this.repository.replaceUserRoles({
      userId: user.id,
      roles: input.roles,
      activeRole,
      actorId: input.actorId,
    });
    const needsKepalaCouplingWarning =
      input.roles.includes(AppRole.KEPALA) &&
      !(await this.repository.isKepalaSatker(input.pegawaiId));
    return ok({ needsKepalaCouplingWarning });
  }
}
