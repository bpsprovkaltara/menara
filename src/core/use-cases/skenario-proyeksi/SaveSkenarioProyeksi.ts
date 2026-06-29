import type { PrismaClient, JenisSkenario } from "@/generated/prisma/client";
import {
  ISkenarioProyeksiRepository,
} from "@/core/repositories/ISkenarioProyeksiRepository";
import { SkenarioProyeksi } from "@/core/entities/SkenarioProyeksi";
import { NotFoundError, ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import type { SkenarioDetailItem } from "./HitungSkenarioProyeksi";

export interface SaveSkenarioInput {
  id?: string;
  pegawaiId: string;
  nama: string;
  jenis: JenisSkenario;
  tahunMulai: number;
  bulanMulai: number;
  predikatAsumsiId?: string | null;
  catatan?: string | null;
  createdBy?: string | null;
  details?: SkenarioDetailItem[];
}

export class SaveSkenarioProyeksi {
  constructor(
    private readonly repo: ISkenarioProyeksiRepository,
    private readonly prisma: PrismaClient
  ) {}

  async execute(
    input: SaveSkenarioInput
  ): Promise<Result<SkenarioProyeksi, DomainError>> {
    // Validate pegawai
    const pegawai = await this.prisma.pegawai.findFirst({
      where: { id: input.pegawaiId, deletedAt: null },
    });
    if (!pegawai) {
      return err(
        new NotFoundError(
          `Pegawai dengan id "${input.pegawaiId}" tidak ditemukan`
        )
      );
    }

    // Validate predikat asumsi if provided
    if (input.predikatAsumsiId) {
      const predikat = await this.prisma.predikatSkp.findUnique({
        where: { id: input.predikatAsumsiId },
      });
      if (!predikat) {
        return err(
          new NotFoundError(
            `Predikat SKP dengan id "${input.predikatAsumsiId}" tidak ditemukan`
          )
        );
      }
    }

    if (!input.nama.trim()) {
      return err(new ValidationError("Nama skenario tidak boleh kosong"));
    }

    const saved = await this.repo.save({
      id: input.id,
      pegawaiId: input.pegawaiId,
      nama: input.nama.trim(),
      jenis: input.jenis,
      tahunMulai: input.tahunMulai,
      bulanMulai: input.bulanMulai,
      predikatAsumsiId: input.predikatAsumsiId ?? null,
      catatan: input.catatan ?? null,
      createdBy: input.createdBy ?? null,
      details: (input.details ?? []).map((d) => ({
        tahun: d.tahun,
        bulan: d.bulan,
        predikatSkpId: d.predikatSkpId ?? null,
        akManual: d.akManual ?? null,
      })),
    });

    return ok(saved);
  }
}
