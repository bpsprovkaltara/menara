import {
  IRencanaPenugasanRepository,
  RencanaPenugasanFilter,
  CreateRencanaPenugasanDTO,
  UpdateRencanaPenugasanDTO,
} from "@/core/repositories/IRencanaPenugasanRepository";
import { RencanaPenugasan } from "@/core/entities/RencanaPenugasan";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import { Prisma } from "@/generated/prisma/client";
import type { PrismaClient } from "@/generated/prisma/client";

/** Bentuk baris `rencana_penugasan` yang dikembalikan Prisma. */
type RencanaPenugasanRow = Awaited<
  ReturnType<PrismaClient["rencanaPenugasan"]["findFirstOrThrow"]>
>;

function mapToEntity(raw: RencanaPenugasanRow): RencanaPenugasan {
  return RencanaPenugasan.reconstitute({
    id: raw.id,
    tahun: raw.tahun,
    jenis: raw.jenis,
    pegawaiId: raw.pegawaiId,
    formasiJabatanId: raw.formasiJabatanId,
    tanggalEfektif: raw.tanggalEfektif,
    jumlah: raw.jumlah,
    catatan: raw.catatan,
    createdById: raw.createdById,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    deletedAt: raw.deletedAt,
  });
}

export class PrismaRencanaPenugasanRepository
  implements IRencanaPenugasanRepository
{
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<RencanaPenugasan | null> {
    const raw = await this.prisma.rencanaPenugasan.findFirst({
      where: { id, deletedAt: null },
    });
    return raw ? mapToEntity(raw) : null;
  }

  async findAll(
    filter: RencanaPenugasanFilter
  ): Promise<{ data: RencanaPenugasan[]; total: number }> {
    const { tahun, jenis, satkerIds, page = 1, limit = 20 } = filter;
    const skip = (page - 1) * limit;

    const where: Prisma.RencanaPenugasanWhereInput = { deletedAt: null };
    if (tahun !== undefined) where.tahun = tahun;
    if (jenis) where.jenis = jenis;
    // Aturan satu ujung: baris terlihat kalau formasi.satkerId ATAU
    // pegawai.unitKerjaId ada di scope. Baris tanpa salah satu relasi
    // (mis. PEGAWAI_BARU tanpa pegawai) otomatis gugur dari sisi itu karena
    // filter relasi Prisma memakai semantik EXISTS.
    if (satkerIds && satkerIds.length > 0) {
      where.OR = [
        { formasiJabatan: { satkerId: { in: satkerIds } } },
        { pegawai: { unitKerjaId: { in: satkerIds } } },
      ];
    }

    const [data, total] = await this.prisma.$transaction(async (tx) => {
      const data = await tx.rencanaPenugasan.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ tahun: "desc" }, { createdAt: "desc" }],
      });
      const total = await tx.rencanaPenugasan.count({ where });
      return [data, total] as const;
    }, { isolationLevel: "RepeatableRead" });

    return { data: data.map(mapToEntity), total };
  }

  async findPegawaiSummary(id: string) {
    return this.prisma.pegawai.findUnique({
      where: { id },
      select: { id: true, unitKerjaId: true, status: true, deletedAt: true },
    });
  }

  async findFormasiSummary(id: string) {
    return this.prisma.formasiJabatan.findUnique({
      where: { id },
      select: { id: true, satkerId: true, deletedAt: true },
    });
  }

  async create(dto: CreateRencanaPenugasanDTO): Promise<RencanaPenugasan> {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.rencanaPenugasan.create({ data: { ...dto } })
    );
    return mapToEntity(raw);
  }

  async update(
    id: string,
    dto: UpdateRencanaPenugasanDTO
  ): Promise<RencanaPenugasan> {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.rencanaPenugasan.update({
        where: { id },
        data: {
          ...(dto.tahun !== undefined && { tahun: dto.tahun }),
          ...(dto.tanggalEfektif !== undefined && {
            tanggalEfektif: dto.tanggalEfektif,
          }),
          ...(dto.jumlah !== undefined && { jumlah: dto.jumlah }),
          ...(dto.catatan !== undefined && { catatan: dto.catatan }),
        },
      })
    );
    return mapToEntity(raw);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.rencanaPenugasan.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
