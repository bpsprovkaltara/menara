import { AppRole, StatusPegawai } from "@/generated/prisma/enums";
import type {
  CreateUserAccountInput,
  IUserAccountRepository,
} from "@/core/repositories/IUserAccountRepository";
import type { DomainError } from "@/core/errors/domain-error";
import {
  AuthorizationError,
  ConflictError,
  NotFoundError,
} from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { canManageRole } from "@/shared/lib/roles";

export const ACCOUNT_ELIGIBLE_STATUSES: StatusPegawai[] = [
  StatusPegawai.AKTIF,
  StatusPegawai.CUTI,
];

/**
 * Buat akun user untuk pegawai — hanya pegawai aktif/cuti yang belum punya
 * akun live. Role awal harus dalam wewenang actor (ADMIN hanya KEPALA/PEGAWAI).
 * User, roles, dan audit log ditulis satu transaksi.
 */
export class CreatePegawaiAccount {
  constructor(private readonly repository: IUserAccountRepository) {}

  async execute({
    actorRole,
    ...input
  }: CreateUserAccountInput & { actorRole: AppRole }): Promise<
    Result<{ userId: string }, DomainError>
  > {
    if (
      actorRole !== AppRole.SUPER_ADMIN &&
      input.roles.some((role) => !canManageRole(actorRole, role))
    ) {
      return err(new AuthorizationError());
    }
    const eligibility = await this.repository.findPegawaiAccountEligibility(
      input.pegawaiId
    );
    if (!eligibility) return err(new NotFoundError("Pegawai tidak ditemukan."));
    if (!ACCOUNT_ELIGIBLE_STATUSES.includes(eligibility.status)) {
      return err(
        new ConflictError(
          "Akun hanya dapat dibuat untuk pegawai aktif atau cuti."
        )
      );
    }
    if (eligibility.hasLiveAccount) {
      return err(new ConflictError("Pegawai sudah memiliki akun."));
    }
    const userId = await this.repository.createUserAccount(input);
    return ok({ userId });
  }
}
