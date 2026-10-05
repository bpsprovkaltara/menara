import { ITiketRepository } from "@/core/repositories/ITiketRepository";
import { Tiket } from "@/core/entities/Tiket";
import { StatusTiket } from "@/generated/prisma/enums";
import { DomainError, NotFoundError } from "@/core/errors/domain-error";
import { ok, err, type Result } from "@/shared-kernel/result";

export interface UpdateStatusTiketInput {
  id: string;
  status: StatusTiket;
  actorId: string;
}

export class UpdateStatusTiket {
  constructor(private readonly repo: ITiketRepository) {}

  async execute(input: UpdateStatusTiketInput): Promise<Result<Tiket, DomainError>> {
    const tiket = await this.repo.findById(input.id);
    if (!tiket) return err(new NotFoundError("Tiket tidak ditemukan"));

    const updated = await this.repo.update(input.id, {
      status: input.status,
      ditanganiOlehId: tiket.ditanganiOlehId ?? input.actorId,
    });

    return ok(updated);
  }
}
