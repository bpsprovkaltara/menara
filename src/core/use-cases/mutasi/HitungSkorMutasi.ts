import { IMutasiQuery } from "@/core/repositories/IMutasiQuery";
import { IPenilaianMutasiRepository } from "@/core/repositories/IPenilaianMutasiRepository";
import { PenilaianMutasi } from "@/core/entities/PenilaianMutasi";
import {
  poinDariLabel,
  poinDariRentang,
  totalPoin,
  KomponenSkor,
} from "@/shared/utils/skoring";
import { hitungMasaKerja } from "@/shared/utils/masa-kerja";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface HitungSkorMutasiInput {
  pegawaiId: string;
  periode: string;
  jenisMutasi?: string | null;
  pengajuanMutasi?: string | null;
}

export interface SkorMutasiResult {
  penilaian: PenilaianMutasi;
  /** Rincian per kriteria — dihitung, tidak disimpan. */
  komponen: KomponenSkor[];
  total: number;
  masaKerjaBulan: number | null;
}

/**
 * Menghitung skor kelayakan mutasi dari masa kerja + situasi keluarga, lalu
 * menyimpan totalnya ke `penilaian_mutasi` (upsert per periode). Nilai poin
 * tiap kriteria berasal dari `parameter_poin`, bukan dari kode.
 */
export class HitungSkorMutasi {
  constructor(
    private readonly query: IMutasiQuery,
    private readonly repo: IPenilaianMutasiRepository
  ) {}

  async execute(input: HitungSkorMutasiInput): Promise<Result<SkorMutasiResult, DomainError>> {
    const pegawai = await this.query.findPegawaiUntukSkoring(input.pegawaiId);
    if (!pegawai) {
      return err(new NotFoundError(`Pegawai dengan id "${input.pegawaiId}" tidak ditemukan`
      ));
    }

    const params = await this.query.findParameterPoinMutasi();

    // Masa kerja dihitung dari TMT CPNS — anchor terbaik yang tersedia.
    const durasi = hitungMasaKerja(pegawai.tmtCpns);
    const masaKerjaBulan = durasi ? durasi.tahun * 12 + durasi.bulan : null;

    const komponen: KomponenSkor[] = [
      poinDariRentang(params, "Masa Kerja", masaKerjaBulan),
      poinDariLabel(params, "Pasangan", pegawai.statusPasangan),
      poinDariLabel(params, "Orang Tua", pegawai.statusOrangTua),
    ];
    const total = totalPoin(komponen);

    const penilaian = await this.repo.upsert({
      pegawaiId: input.pegawaiId,
      periode: input.periode,
      totalPoin: total,
      jenisMutasi: input.jenisMutasi ?? null,
      pengajuanMutasi: input.pengajuanMutasi ?? null,
    });

    return ok({ penilaian, komponen, total, masaKerjaBulan });
  }
}
