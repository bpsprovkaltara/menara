import type { IKinaraTimSyncStore, KeadaanSinkron } from "@/core/repositories/IKinaraTimSyncStore";
import { ok, type Result } from "@/shared-kernel/result";
import type { DomainError } from "@/core/errors/domain-error";

export interface StatusSinkronTim extends KeadaanSinkron {
  dikonfigurasi: boolean;
}

/** Keadaan sinkronisasi untuk halaman status. */
export class BacaStatusSinkronTim {
  constructor(private readonly store: IKinaraTimSyncStore, private readonly dikonfigurasi: boolean) {}

  async execute(): Promise<Result<StatusSinkronTim, DomainError>> {
    return ok({ dikonfigurasi: this.dikonfigurasi, ...(await this.store.baca()) });
  }
}
