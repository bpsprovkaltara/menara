import { randomUUID } from "crypto";
import type { PrismaClient, JenisSkenario } from "@/generated/prisma/client";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import {
  ISkenarioProyeksiRepository,
  SaveSkenarioDTO,
} from "@/core/repositories/ISkenarioProyeksiRepository";
import {
  SkenarioProyeksi,
  type DetailSkenarioProps,
} from "@/core/entities/SkenarioProyeksi";

/** Baris `skenario_proyeksi` dengan detail disertakan. */
interface SkenarioRow {
  id: string;
  pegawaiId: string;
  nama: string;
  jenis: JenisSkenario;
  tahunMulai: number;
  bulanMulai: number;
  predikatAsumsiId: string | null;
  catatan: string | null;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
  details: {
    id: string;
    skenarioId: string;
    tahun: number;
    bulan: number;
    predikatSkpId: string | null;
    akManual: number | null;
  }[];
}

function mapToEntity(raw: SkenarioRow): SkenarioProyeksi {
  return SkenarioProyeksi.reconstitute({
    id: raw.id,
    pegawaiId: raw.pegawaiId,
    nama: raw.nama,
    jenis: raw.jenis,
    tahunMulai: raw.tahunMulai,
    bulanMulai: raw.bulanMulai,
    predikatAsumsiId: raw.predikatAsumsiId,
    catatan: raw.catatan,
    createdBy: raw.createdBy,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    details: raw.details.map(
      (d): DetailSkenarioProps => ({
        id: d.id,
        skenarioId: d.skenarioId,
        tahun: d.tahun,
        bulan: d.bulan,
        predikatSkpId: d.predikatSkpId,
        akManual: d.akManual,
      })
    ),
  });
}

const includeDetails = { details: true } as const;

export class PrismaSkenarioProyeksiRepository
  implements ISkenarioProyeksiRepository
{
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<SkenarioProyeksi | null> {
    const raw = await this.prisma.skenarioProyeksi.findUnique({
      where: { id },
      include: includeDetails,
    });
    return raw ? mapToEntity(raw) : null;
  }

  async findByPegawai(pegawaiId: string): Promise<SkenarioProyeksi[]> {
    const rows = await this.prisma.skenarioProyeksi.findMany({
      where: { pegawaiId },
      include: includeDetails,
      orderBy: { createdAt: "desc" },
    });
    return rows.map(mapToEntity);
  }

  /**
   * Create or update scenario. When id is provided, updates header and replaces
   * all detail rows (delete + createMany). When no id, creates fresh.
   */
  save(dto: SaveSkenarioDTO): Promise<SkenarioProyeksi> {
    return withPrismaErrorMapping(() => this.saveUnmapped(dto));
  }

  private async saveUnmapped(dto: SaveSkenarioDTO): Promise<SkenarioProyeksi> {
    if (dto.id) {
      // Update: replace details atomically
      const existingId = dto.id; // capture for closure narrowing
      const raw = await this.prisma.$transaction(async (tx) => {
        await tx.detailSkenarioProyeksi.deleteMany({
          where: { skenarioId: existingId },
        });
        return tx.skenarioProyeksi.update({
          where: { id: existingId },
          data: {
            nama: dto.nama,
            jenis: dto.jenis,
            tahunMulai: dto.tahunMulai,
            bulanMulai: dto.bulanMulai,
            predikatAsumsiId: dto.predikatAsumsiId,
            catatan: dto.catatan,
            details: {
              createMany: {
                data: dto.details.map((d) => ({
                  id: randomUUID(),
                  tahun: d.tahun,
                  bulan: d.bulan,
                  predikatSkpId: d.predikatSkpId,
                  akManual: d.akManual,
                })),
              },
            },
          },
          include: includeDetails,
        });
      });
      return mapToEntity(raw);
    }

    // Create
    const raw = await this.prisma.skenarioProyeksi.create({
      data: {
        id: randomUUID(),
        pegawaiId: dto.pegawaiId,
        nama: dto.nama,
        jenis: dto.jenis,
        tahunMulai: dto.tahunMulai,
        bulanMulai: dto.bulanMulai,
        predikatAsumsiId: dto.predikatAsumsiId,
        catatan: dto.catatan,
        createdBy: dto.createdBy,
        details: {
          createMany: {
            data: dto.details.map((d) => ({
              id: randomUUID(),
              tahun: d.tahun,
              bulan: d.bulan,
              predikatSkpId: d.predikatSkpId,
              akManual: d.akManual,
            })),
          },
        },
      },
      include: includeDetails,
    });
    return mapToEntity(raw);
  }

  async delete(id: string): Promise<void> {
    await withPrismaErrorMapping(() =>
      this.prisma.skenarioProyeksi.delete({ where: { id } })
    );
  }
}
