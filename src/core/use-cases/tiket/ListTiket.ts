import { ITiketRepository } from "@/core/repositories/ITiketRepository";
import { IPengelolaSapaSdmRepository } from "@/core/repositories/IPengelolaSapaSdmRepository";
import { Tiket } from "@/core/entities/Tiket";
import { AppRole, KategoriTiket, StatusTiket } from "@/generated/prisma/enums";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface ListTiketActor {
  userId: string;
  role: AppRole;
}

export interface ListTiketInput {
  actor: ListTiketActor;
  kategori?: KategoriTiket;
  status?: StatusTiket;
  page?: number;
  limit?: number;
}

export interface ListTiketResult {
  data: Tiket[];
  total: number;
}

/**
 * Aturan visibilitas:
 * - PEGAWAI / KEPALA  → hanya melihat tiket yang mereka buat sendiri.
 * - ADMIN             → melihat semua tiket KECUALI kategori SAPA_SDM,
 *                        kecuali dia terdaftar di daftar pengelola SAPA SDM.
 * - SUPER_ADMIN       → melihat semua tiket termasuk SAPA_SDM (pengawasan
 *                        sistem). Perlu dikonfirmasi ulang ke pembimbing
 *                        apakah ini sesuai kebijakan biro SDM.
 */
export class ListTiket {
  constructor(
    private readonly repo: ITiketRepository,
    private readonly pengelolaSapaSdmRepo: IPengelolaSapaSdmRepository
  ) {}

  async execute(input: ListTiketInput): Promise<Result<ListTiketResult, DomainError>> {
    const filter: Parameters<ITiketRepository["findAll"]>[0] = {
      kategori: input.kategori,
      status: input.status,
      page: input.page,
      limit: input.limit,
    };

    if (input.actor.role === "PEGAWAI" || input.actor.role === "KEPALA") {
      filter.pembuatId = input.actor.userId;
    } else if (input.actor.role === "ADMIN") {
      const berwenangSapaSdm = await this.pengelolaSapaSdmRepo.isPengelola(
        input.actor.userId
      );
      if (!berwenangSapaSdm) {
        filter.excludeKategori = ["SAPA_SDM"];
      }
    }
    // SUPER_ADMIN: tidak ada pembatasan tambahan.

    return ok(await this.repo.findAll(filter));
  }
}
