import {
  IPeriodePerencanaanRepository,
  CreatePeriodePerencanaanDTO,
} from "@/core/repositories/IPeriodePerencanaanRepository";
import { PeriodePerencanaan } from "@/core/entities/PeriodePerencanaan";
import { ConflictError } from "@/core/errors/domain-error";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import type { PrismaClient } from "@/generated/prisma/client";

type PeriodePerencanaanRow = Awaited<
  ReturnType<PrismaClient["periodePerencanaan"]["findFirstOrThrow"]>
>;

function mapToEntity(raw: PeriodePerencanaanRow): PeriodePerencanaan {
  return PeriodePerencanaan.reconstitute({
    id: raw.id,
    tahun: raw.tahun,
    semester: raw.semester,
    tanggalMulai: raw.tanggalMulai,
    tanggalSelesai: raw.tanggalSelesai,
    finalisasiPada: raw.finalisasiPada,
    finalisasiOlehId: raw.finalisasiOlehId,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  });
}

export class PrismaPeriodePerencanaanRepository
  implements IPeriodePerencanaanRepository
{
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<PeriodePerencanaan | null> {
    const raw = await this.prisma.periodePerencanaan.findUnique({ where: { id } });
    return raw ? mapToEntity(raw) : null;
  }

  async findActive(): Promise<PeriodePerencanaan | null> {
    const raw = await this.prisma.periodePerencanaan.findFirst({
      where: { finalisasiPada: null },
      orderBy: [{ tahun: "asc" }, { semester: "asc" }],
    });
    return raw ? mapToEntity(raw) : null;
  }

  async findByTahunSemester(
    tahun: number,
    semester: number
  ): Promise<PeriodePerencanaan | null> {
    const raw = await this.prisma.periodePerencanaan.findUnique({
      where: { tahun_semester: { tahun, semester } },
    });
    return raw ? mapToEntity(raw) : null;
  }

  async create(dto: CreatePeriodePerencanaanDTO): Promise<PeriodePerencanaan> {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.periodePerencanaan.create({ data: { ...dto } })
    );
    return mapToEntity(raw);
  }

  async finalisasi(
    id: string,
    olehId: string,
    pada: Date
  ): Promise<PeriodePerencanaan> {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.$transaction(async (tx) => {
        // Compare-and-swap: tulis hanya kalau belum difinalisasi proses lain.
        // count === 0 → race kalah; $transaction di-rollback Prisma.
        const { count } = await tx.periodePerencanaan.updateMany({
          where: { id, finalisasiPada: null },
          data: { finalisasiPada: pada, finalisasiOlehId: olehId },
        });
        if (count === 0) {
          throw new ConflictError(
            "Periode ini sudah difinalisasi oleh proses lain."
          );
        }
        return tx.periodePerencanaan.findUniqueOrThrow({ where: { id } });
      })
    );
    return mapToEntity(raw);
  }

  async list(): Promise<PeriodePerencanaan[]> {
    const rows = await this.prisma.periodePerencanaan.findMany({
      orderBy: [{ tahun: "asc" }, { semester: "asc" }],
    });
    return rows.map(mapToEntity);
  }
}
