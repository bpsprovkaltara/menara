import type { IUsulanKpStore } from "@/core/repositories/IUsulanKpStore";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, err, type Result } from "@/shared-kernel/result";

export class DeleteUsulan {
  constructor(private readonly store: IUsulanKpStore) {}

  async execute(id: string): Promise<Result<void, DomainError>> {
    const existing = await this.store.findById(id);
    if (!existing) {
      return err(new NotFoundError(`Usulan "${id}" tidak ditemukan.`));
    }
    await this.store.delete(id);
    return ok(undefined);
  }
}
