import { StatusPegawai } from "@/generated/prisma/enums";
import type {
  CreateUserAccountInput,
  IUserAccountRepository,
} from "@/core/repositories/IUserAccountRepository";
import type { DomainError } from "@/core/errors/domain-error";
import {
  ConflictError,
  NotFoundError,
} from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export const ACCOUNT_ELIGIBLE_STATUSES: StatusPegawai[] = [
  StatusPegawai.AKTIF,
  StatusPegawai.CUTI,
];

/**
 * Buat akun user untuk pegawai — hanya pegawai aktif/cuti yang belum punya
 * akun live. User, roles, dan audit log ditulis satu transaksi.
 */
export class CreatePegawaiAccount {
  constructor(private readonly repository: IUserAccountRepository) {}

  async execute(
    input: CreateUserAccountInput
  ): Promise<Result<{ userId: string }, DomainError>> {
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
