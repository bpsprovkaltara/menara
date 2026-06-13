import { PrismaClient } from "@/generated/prisma/client";
import { IPenilaianTugasBelajarRepository } from "@/core/repositories/IPenilaianTugasBelajarRepository";
import { HitungSkorTugasBelajar } from "./HitungSkorTugasBelajar";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface RescoreGagalTb {
  pegawaiId: string;
  pesan: string;
}

export interface RescoreSemuaTbResult {
  periode: string;
  diproses: number;
  gagal: RescoreGagalTb[];
}

/**
 * Hitung ulang skor TUGAS BELAJAR seluruh pegawai aktif untuk satu periode.
 * Pola identik dengan `RescoreSemuaMutasiUntukPeriode` — kegagalan per pegawai
 * dikumpulkan tanpa menghentikan batch.
 */
export class RescoreSemuaTugasBelajarUntukPeriode {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: IPenilaianTugasBelajarRepository
  ) {}

  async execute(periode: string): Promise<Result<RescoreSemuaTbResult, DomainError>> {
    const inner = new HitungSkorTugasBelajar(this.prisma, this.repo);
    const list = await this.prisma.pegawai.findMany({
      where: { deletedAt: null },
      select: { id: true },
    });

    let diproses = 0;
    const gagal: RescoreGagalTb[] = [];
    for (const p of list) {
      const result = await inner.execute({ pegawaiId: p.id, periode });
      if (result.ok) {
        diproses += 1;
      } else {
        gagal.push({
          pegawaiId: p.id,
          pesan: result.error.message,
        });
      }
    }
    return ok({ periode, diproses, gagal });
  }
}
