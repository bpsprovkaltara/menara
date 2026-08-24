import {
  IFormasiJabatanRepository,
  FormasiJabatanFilter,
  CreateFormasiJabatanDTO,
  UpdateFormasiJabatanDTO,
} from "@/core/repositories/IFormasiJabatanRepository";
import { FormasiJabatan } from "@/core/entities/FormasiJabatan";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import { Prisma } from "@/generated/prisma/client";
import type { PrismaClient } from "@/generated/prisma/client";

/** Bentuk baris `formasi_jabatan` yang dikembalikan Prisma. */
type FormasiJabatanRow = Awaited<
  ReturnType<PrismaClient["formasiJabatan"]["findFirstOrThrow"]>
>;

function mapToEntity(raw: FormasiJabatanRow): FormasiJabatan {
  return FormasiJabatan.reconstitute({
    id: raw.id,
    satkerId: raw.satkerId,
    namaJabatan: raw.namaJabatan,
    jenisJabatan: raw.jenisJabatan,
    jenjangJabatanId: raw.jenjangJabatanId,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    deletedAt: raw.deletedAt,
  });
}

export class PrismaFormasiJabatanRepository
  implements IFormasiJabatanRepository
{
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<FormasiJabatan | null> {
    const raw = await this.prisma.formasiJabatan.findFirst({
      where: { id, deletedAt: null },
    });
    return raw ? mapToEntity(raw) : null;
  }

  async findAll(
    filter: FormasiJabatanFilter
  ): Promise<{ data: FormasiJabatan[]; total: number }> {
    const {
      search,
      satkerId,
      jenisJabatan,
      jenjangJabatanId,
      page = 1,
      limit = 20,
    } = filter;
    const skip = (page - 1) * limit;

    const where: Prisma.FormasiJabatanWhereInput = { deletedAt: null };
    if (search) {
      where.namaJabatan = { contains: search, mode: "insensitive" };
    }
    if (satkerId) where.satkerId = satkerId;
    if (jenisJabatan) where.jenisJabatan = jenisJabatan;
    if (jenjangJabatanId) where.jenjangJabatanId = jenjangJabatanId;

    const [data, total] = await this.prisma.$transaction(async (tx) => {
      const data = await tx.formasiJabatan.findMany({
        where,
        skip,
        take: limit,
        orderBy: { namaJabatan: "asc" },
      });
      const total = await tx.formasiJabatan.count({ where });
      return [data, total] as const;
    }, { isolationLevel: "RepeatableRead" });

    return { data: data.map(mapToEntity), total };
  }

  async create(dto: CreateFormasiJabatanDTO): Promise<FormasiJabatan> {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.formasiJabatan.create({ data: { ...dto } })
    );
    return mapToEntity(raw);
  }

  async update(
    id: string,
    dto: UpdateFormasiJabatanDTO
  ): Promise<FormasiJabatan> {
    const raw = await this.prisma.formasiJabatan.update({
      where: { id },
      data: { ...dto },
    });
    return mapToEntity(raw);
  }

  /**
   * Soft delete, jadi `ON DELETE SET NULL` pada `unit_kerja.formasi_kepala_id`
   * tidak pernah terpicu. Penanda slot kepala dikosongkan di sini, dalam
   * transaksi yang sama, supaya tidak ada unit yang menunjuk formasi terhapus —
   * kondisi yang akan membuat penetapan kepala satker menolak terus tanpa
   * sebab yang terlihat.
   *
   * Diletakkan di repository, bukan di use case, agar tiap pemanggil
   * `delete()` ikut terjaga tanpa harus mengingat aturan ini.
   */
  async delete(id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.unitKerja.updateMany({
        where: { formasiKepalaId: id },
        data: { formasiKepalaId: null },
      });
      await tx.formasiJabatan.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
    });
  }
}
