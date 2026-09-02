import {
  ITimKerjaRepository,
  TimKerjaFilter,
} from "@/core/repositories/ITimKerjaRepository";
import { TimKerja } from "@/core/entities/TimKerja";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";
import type { JenisSatker } from "@/generated/prisma/client";

export interface ListTimKerjaInput {
  unitKerjaId?: string;
  /** Scope KEPALA (subtree) — meniru `PegawaiFilter`; tidak menimpa `unitKerjaId`. */
  unitKerjaIds?: string[];
  jenisSatker?: JenisSatker;
  fungsiTimId?: string;
  search?: string;
  page?: number;
  take?: number;
}

export interface RingkasanTimKerja {
  anggotaTotal: number;
  slot: { id: string; kode?: never }[];
}

export interface TimKerjaListItem {
  tim: TimKerja;
  ringkasan: RingkasanTimKerja;
}

export class ListTimKerja {
  constructor(private readonly timRepo: ITimKerjaRepository) {}

  async execute(
    input: ListTimKerjaInput = {},
  ): Promise<Result<{ rows: TimKerjaListItem[]; total: number }, DomainError>> {
    const page = input.page ?? 1;
    const take = input.take ?? 20;
    const filter: TimKerjaFilter = {
      unitKerjaId: input.unitKerjaId,
      unitKerjaIds: input.unitKerjaIds,
      jenisSatker: input.jenisSatker,
      fungsiTimId: input.fungsiTimId,
      search: input.search,
      skip: (page - 1) * take,
      take,
    };

    const { rows, total } = await this.timRepo.findAll(filter);

    const items: TimKerjaListItem[] = [];
    for (const tim of rows) {
      const anggotaTotal = await this.timRepo.countAnggotaAktif(tim.id);
      items.push({
        tim,
        ringkasan: {
          anggotaTotal,
          slot: tim.jabatanPenugasanIds.map((id) => ({ id })),
        },
      });
    }

    return ok({ rows: items, total });
  }
}
