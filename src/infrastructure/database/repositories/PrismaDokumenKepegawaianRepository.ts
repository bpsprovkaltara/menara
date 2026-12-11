import {
  IDokumenKepegawaianRepository,
  DokumenKepegawaianFilter,
  CreateDokumenKepegawaianDTO,
  UpdateDokumenKepegawaianDTO,
} from "@/core/repositories/IDokumenKepegawaianRepository";
import { DokumenKepegawaian } from "@/core/entities/DokumenKepegawaian";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import { paginate } from "@/infrastructure/database/prisma/paginate";
import { JenisDokumen, Prisma , type PrismaClient } from "@/generated/prisma/client";

function mapToEntity(raw: {
  id: string;
  pegawaiId: string;
  uploadedById: string | null;
  jenis: JenisDokumen;
  nama: string;
  fileUrl: string;
  fileSize: number | null;
  mimeType: string | null;
  keterangan: string | null;
  uploadedAt: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}): DokumenKepegawaian {
  return DokumenKepegawaian.reconstitute({
    id: raw.id,
    pegawaiId: raw.pegawaiId,
    uploadedById: raw.uploadedById,
    jenis: raw.jenis,
    nama: raw.nama,
    fileUrl: raw.fileUrl,
    fileSize: raw.fileSize,
    mimeType: raw.mimeType,
    keterangan: raw.keterangan,
    uploadedAt: raw.uploadedAt,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    deletedAt: raw.deletedAt,
  });
}

export class PrismaDokumenKepegawaianRepository implements IDokumenKepegawaianRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<DokumenKepegawaian | null> {
    const raw = await this.prisma.dokumenKepegawaian.findFirst({
      where: { id, deletedAt: null },
    });
    if (!raw) return null;
    return mapToEntity(raw);
  }

  async findAll(filter: DokumenKepegawaianFilter): Promise<{ data: DokumenKepegawaian[]; total: number }> {
    const { pegawaiId, jenis, page, limit } = filter;

    const where: Prisma.DokumenKepegawaianWhereInput = { deletedAt: null };

    if (pegawaiId) where.pegawaiId = pegawaiId;
    if (jenis) where.jenis = jenis;

    const { rows, total } = await paginate(
      this.prisma,
      (tx) => tx.dokumenKepegawaian,
      {
        page,
        limit,
        where,
        orderBy: { uploadedAt: "desc" },
        isolationLevel: "RepeatableRead",
      }
    );

    return { data: rows.map(mapToEntity), total };
  }

  async create(dto: CreateDokumenKepegawaianDTO): Promise<DokumenKepegawaian> {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.dokumenKepegawaian.create({
        data: {
          id: dto.id,
          pegawaiId: dto.pegawaiId,
          uploadedById: dto.uploadedById ?? null,
          jenis: dto.jenis,
          nama: dto.nama,
          fileUrl: dto.fileUrl,
          fileSize: dto.fileSize ?? null,
          mimeType: dto.mimeType ?? null,
          keterangan: dto.keterangan ?? null,
        },
      })
    );
    return mapToEntity(raw);
  }

  async update(id: string, dto: UpdateDokumenKepegawaianDTO): Promise<DokumenKepegawaian> {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.dokumenKepegawaian.update({
        where: { id },
        data: {
          ...(dto.jenis !== undefined && { jenis: dto.jenis }),
          ...(dto.nama !== undefined && { nama: dto.nama }),
          ...(dto.fileUrl !== undefined && { fileUrl: dto.fileUrl }),
          ...(dto.fileSize !== undefined && { fileSize: dto.fileSize }),
          ...(dto.mimeType !== undefined && { mimeType: dto.mimeType }),
          ...(dto.keterangan !== undefined && { keterangan: dto.keterangan }),
        },
      })
    );
    return mapToEntity(raw);
  }

  async delete(id: string): Promise<void> {
    await withPrismaErrorMapping(() =>
      this.prisma.dokumenKepegawaian.update({
        where: { id },
        data: { deletedAt: new Date() },
      })
    );
  }
}
