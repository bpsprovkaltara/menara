import { PrismaClient } from "@/generated/prisma/client";
import { IPenilaianTugasBelajarRepository } from "@/core/repositories/IPenilaianTugasBelajarRepository";
import { HitungSkorTugasBelajar } from "./HitungSkorTugasBelajar";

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

  async execute(periode: string): Promise<RescoreSemuaTbResult> {
    const inner = new HitungSkorTugasBelajar(this.prisma, this.repo);
    const list = await this.prisma.pegawai.findMany({
      where: { deletedAt: null },
      select: { id: true },
    });

    let diproses = 0;
    const gagal: RescoreGagalTb[] = [];
    for (const p of list) {
      try {
        await inner.execute({ pegawaiId: p.id, periode });
        diproses += 1;
      } catch (e) {
        gagal.push({
          pegawaiId: p.id,
          pesan: e instanceof Error ? e.message : String(e),
        });
      }
    }
    return { periode, diproses, gagal };
  }
}
