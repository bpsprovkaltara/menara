import { randomUUID } from "crypto";
import { ITiketRepository } from "@/core/repositories/ITiketRepository";
import { ITiketPesanRepository } from "@/core/repositories/ITiketPesanRepository";
import { TiketPesan } from "@/core/entities/TiketPesan";
import { AppRole } from "@/generated/prisma/enums";
import { DomainError, NotFoundError } from "@/core/errors/domain-error";
import { ok, err, type Result } from "@/shared-kernel/result";

export interface ReplyTiketInput {
  actorId: string;
  actorRole: AppRole;
  tiketId: string;
  isi: string;
}

export class ReplyTiket {
  constructor(
    private readonly repo: ITiketRepository,
    private readonly pesanRepo: ITiketPesanRepository
  ) {}

  async execute(input: ReplyTiketInput): Promise<Result<TiketPesan, DomainError>> {
    const tiket = await this.repo.findById(input.tiketId);
    if (!tiket) return err(new NotFoundError("Tiket tidak ditemukan"));

    const pesan = await this.pesanRepo.create({
      id: randomUUID(),
      tiketId: input.tiketId,
      pengirimId: input.actorId,
      isi: input.isi,
    });

    // Balasan pertama dari staf (bukan ADMIN/SUPER_ADMIN) otomatis
    // memindahkan status dari MENUNGGU ke DIPROSES.
    const isStaf = input.actorRole === "ADMIN" || input.actorRole === "SUPER_ADMIN";
    if (isStaf && tiket.status === "MENUNGGU") {
      await this.repo.update(input.tiketId, {
        status: "DIPROSES",
        ditanganiOlehId: tiket.ditanganiOlehId ?? input.actorId,
      });
    }

    return ok(pesan);
  }
}
