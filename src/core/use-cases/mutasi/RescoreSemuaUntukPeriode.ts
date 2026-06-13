import { PrismaClient } from "@/generated/prisma/client";
import { IPenilaianMutasiRepository } from "@/core/repositories/IPenilaianMutasiRepository";
import { HitungSkorMutasi } from "./HitungSkorMutasi";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface RescoreGagal {
  pegawaiId: string;
  pesan: string;
}

export interface RescoreSemuaMutasiResult {
  periode: string;
  diproses: number;
  gagal: RescoreGagal[];
}

/**
 * Hitung ulang skor MUTASI seluruh pegawai aktif untuk satu periode.
 * Mendelegasikan logika skoring ke `HitungSkorMutasi` agar tetap satu sumber
 * kebenaran. Kegagalan per pegawai dikumpulkan, tidak menghentikan batch.
 */
export class RescoreSemuaMutasiUntukPeriode {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: IPenilaianMutasiRepository
  ) {}

  async execute(periode: string): Promise<Result<RescoreSemuaMutasiResult, DomainError>> {
    const inner = new HitungSkorMutasi(this.prisma, this.repo);
    const list = await this.prisma.pegawai.findMany({
      where: { deletedAt: null },
      select: { id: true },
    });

    let diproses = 0;
    const gagal: RescoreGagal[] = [];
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
