import { PrismaClient, ModulPoin } from "@/generated/prisma/client";
import { IPenilaianTugasBelajarRepository } from "@/core/repositories/IPenilaianTugasBelajarRepository";
import { PenilaianTugasBelajar } from "@/core/entities/PenilaianTugasBelajar";
import { NotFoundError } from "@/core/errors/domain-error";
import {
  poinDariLabel,
  totalPoin,
  KomponenSkor,
} from "@/shared/utils/skoring";

export interface HitungSkorTugasBelajarInput {
  pegawaiId: string;
  periode: string;
  jenjangTujuan?: string | null;
}

export interface SkorTugasBelajarResult {
  penilaian: PenilaianTugasBelajar;
  /** Rincian per kriteria — dihitung, tidak disimpan. */
  komponen: KomponenSkor[];
  total: number;
}

/**
 * Menghitung skor kelayakan tugas belajar dari pengalaman pengembangan, lalu
 * menyimpan totalnya ke `penilaian_tugas_belajar` (upsert per periode).
 */
export class HitungSkorTugasBelajar {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: IPenilaianTugasBelajarRepository
  ) {}

  async execute(
    input: HitungSkorTugasBelajarInput
  ): Promise<SkorTugasBelajarResult> {
    const pegawai = await this.prisma.pegawai.findFirst({
      where: { id: input.pegawaiId, deletedAt: null },
      include: { profilPengembangan: true },
    });
    if (!pegawai) {
      throw new NotFoundError(`Pegawai dengan id "${input.pegawaiId}" tidak ditemukan`
      );
    }

    const params = await this.prisma.parameterPoin.findMany({
      where: { modul: ModulPoin.TBIB },
    });
    const profil = pegawai.profilPengembangan;

    const komponen: KomponenSkor[] = [
      poinDariLabel(
        params,
        "Pengalaman Ketua Tim",
        profil?.pengalamanKetuaTim ? "Sudah" : "Belum"
      ),
      poinDariLabel(
        params,
        "Pengelola Anggaran",
        profil?.pengelolaAnggaran ? "Sudah" : "Belum"
      ),
      poinDariLabel(params, "CA/CC", profil?.agenPerubahan ?? "Belum"),
      poinDariLabel(
        params,
        "IST Propinsi/Kabupaten",
        profil?.statusIst ?? "Belum"
      ),
    ];
    const total = totalPoin(komponen);

    const penilaian = await this.repo.upsert({
      pegawaiId: input.pegawaiId,
      periode: input.periode,
      totalPoin: total,
      jenjangTujuan: input.jenjangTujuan ?? null,
    });

    return { penilaian, komponen, total };
  }
}
