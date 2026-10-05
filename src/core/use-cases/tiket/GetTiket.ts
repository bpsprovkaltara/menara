import { ITiketRepository } from "@/core/repositories/ITiketRepository";
import { ITiketPesanRepository } from "@/core/repositories/ITiketPesanRepository";
import { IPengelolaSapaSdmRepository } from "@/core/repositories/IPengelolaSapaSdmRepository";
import { Tiket } from "@/core/entities/Tiket";
import { TiketPesan } from "@/core/entities/TiketPesan";
import { AppRole } from "@/generated/prisma/enums";
import { DomainError, NotFoundError, AuthorizationError } from "@/core/errors/domain-error";
import { ok, err, type Result } from "@/shared-kernel/result";

export interface GetTiketActor {
  userId: string;
  role: AppRole;
}

export interface GetTiketInput {
  actor: GetTiketActor;
  id: string;
}

export interface GetTiketResult {
  tiket: Tiket;
  pesan: TiketPesan[];
}

export class GetTiket {
  constructor(
    private readonly repo: ITiketRepository,
    private readonly pesanRepo: ITiketPesanRepository,
    private readonly pengelolaSapaSdmRepo: IPengelolaSapaSdmRepository
  ) {}

  async execute(input: GetTiketInput): Promise<Result<GetTiketResult, DomainError>> {
    const tiket = await this.repo.findById(input.id);
    if (!tiket) return err(new NotFoundError("Tiket tidak ditemukan"));

    const bolehLihat = await this.bolehLihat(tiket, input.actor);
    if (!bolehLihat) {
      return err(new AuthorizationError("Anda tidak berwenang melihat tiket ini"));
    }

    const pesan = await this.pesanRepo.findByTiketId(tiket.id);
    return ok({ tiket, pesan });
  }

  private async bolehLihat(tiket: Tiket, actor: GetTiketActor): Promise<boolean> {
    if (actor.role === "SUPER_ADMIN") return true;
    if (tiket.pembuatId === actor.userId) return true; // selalu boleh lihat tiket sendiri

    if (actor.role === "ADMIN") {
      if (!tiket.butuhAksesTerbatas) return true;
      return this.pengelolaSapaSdmRepo.isPengelola(actor.userId);
    }

    return false; // PEGAWAI/KEPALA hanya boleh lihat tiket sendiri
  }
}
