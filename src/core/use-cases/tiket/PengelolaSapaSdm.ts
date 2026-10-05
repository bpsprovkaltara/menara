import { IPengelolaSapaSdmRepository } from "@/core/repositories/IPengelolaSapaSdmRepository";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export class ListPengelolaSapaSdm {
  constructor(private readonly repo: IPengelolaSapaSdmRepository) {}

  async execute(): Promise<Result<string[], DomainError>> {
    return ok(await this.repo.listUserIds());
  }
}

export interface SetPengelolaSapaSdmInput {
  userId: string;
  aktifkan: boolean; // true = tambahkan ke daftar, false = keluarkan
}

export class SetPengelolaSapaSdm {
  constructor(private readonly repo: IPengelolaSapaSdmRepository) {}

  async execute(input: SetPengelolaSapaSdmInput): Promise<Result<void, DomainError>> {
    if (input.aktifkan) {
      await this.repo.add(input.userId);
    } else {
      await this.repo.remove(input.userId);
    }
    return ok(undefined);
  }
}
