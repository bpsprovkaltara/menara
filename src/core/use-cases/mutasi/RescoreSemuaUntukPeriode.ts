import { PrismaClient } from "@/generated/prisma/client";
import { IPenilaianMutasiRepository } from "@/core/repositories/IPenilaianMutasiRepository";
import { HitungSkorMutasi } from "./HitungSkorMutasi";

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

  async execute(periode: string): Promise<RescoreSemuaMutasiResult> {
    const inner = new HitungSkorMutasi(this.prisma, this.repo);
    const list = await this.prisma.pegawai.findMany({
      where: { deletedAt: null },
      select: { id: true },
    });

    let diproses = 0;
    const gagal: RescoreGagal[] = [];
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
