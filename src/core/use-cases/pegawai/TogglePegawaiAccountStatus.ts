import type { IUserAccountRepository } from "@/core/repositories/IUserAccountRepository";
import type { DomainError } from "@/core/errors/domain-error";
import {
  AuthorizationError,
  NotFoundError,
  ConflictError,
} from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { canManageRole } from "@/shared/lib/roles";
import { AppRole } from "@/generated/prisma/enums";
import { ACCOUNT_ELIGIBLE_STATUSES } from "./CreatePegawaiAccount";

/**
 * Aktifkan/nonaktifkan akun pegawai. Aktiviasi hanya untuk pegawai
 * aktif/cuti; ADMIN hanya boleh mengelola akun yang perannya bisa dikelola.
 * Status dan audit log ditulis satu transaksi; no-op bila status sama.
 */
export class TogglePegawaiAccountStatus {
  constructor(private readonly repository: IUserAccountRepository) {}

  async execute(input: {
    userId: string;
    pegawaiId: string;
    isActive: boolean;
    actorRole: AppRole;
    actorId: string;
  }): Promise<Result<{ changed: boolean }, DomainError>> {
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
    if (
      input.isActive &&
      (!user.pegawaiStatus ||
        !ACCOUNT_ELIGIBLE_STATUSES.includes(user.pegawaiStatus))
    ) {
      return err(
        new ConflictError(
          "Akun hanya dapat diaktifkan untuk pegawai aktif atau cuti."
        )
      );
    }
    if (user.isActive === input.isActive) return ok({ changed: false });
    await this.repository.setUserActive({
      userId: user.id,
      isActive: input.isActive,
      actorId: input.actorId,
    });
    return ok({ changed: true });
  }
}
