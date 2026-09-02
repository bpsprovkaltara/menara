import {
  IFormasiJabatanRepository,
  FormasiJabatanFilter,
  CreateFormasiJabatanDTO,
  UpdateFormasiJabatanDTO,
} from "@/core/repositories/IFormasiJabatanRepository";
import { FormasiJabatan } from "@/core/entities/FormasiJabatan";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import { paginate } from "@/infrastructure/database/prisma/paginate";
import { Prisma } from "@/generated/prisma/client";
import type { PrismaClient } from "@/generated/prisma/client";

/**
 * Nama, jenis, dan jenjang dibaca dari relasi `jabatan` — tiga kolom itu sudah
 * tidak ada di `formasi_jabatan`. `include` ini wajib ada di setiap query yang
 * memetakan ke entity.
 */
const SERTAKAN_JABATAN = {
  jabatan: {
    select: { nama: true, jenisJabatan: true, jenjangJabatanId: true },
  },
} as const;

type FormasiJabatanRow = Prisma.FormasiJabatanGetPayload<{
  include: typeof SERTAKAN_JABATAN;
}>;

function mapToEntity(raw: FormasiJabatanRow): FormasiJabatan {
  return FormasiJabatan.reconstitute({
    id: raw.id,
    satkerId: raw.satkerId,
    jabatanId: raw.jabatanId,
    namaJabatan: raw.jabatan.nama,
    jenisJabatan: raw.jabatan.jenisJabatan,
    jenjangJabatanId: raw.jabatan.jenjangJabatanId,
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
      include: SERTAKAN_JABATAN,
    });
    return raw ? mapToEntity(raw) : null;
  }

  async findAll(
    filter: FormasiJabatanFilter
  ): Promise<{ data: FormasiJabatan[]; total: number }> {
    const { search, satkerId, jenisJabatan, jenjangJabatanId, page, limit } =
      filter;

    // Pencarian dan filter jenis/jenjang menempuh relasi katalog; ketiganya
    // sudah bukan kolom `formasi_jabatan` lagi.
    const where: Prisma.FormasiJabatanWhereInput = { deletedAt: null };
    const jabatan: Prisma.JabatanWhereInput = {};
    if (search) jabatan.nama = { contains: search, mode: "insensitive" };
    if (jenisJabatan) jabatan.jenisJabatan = jenisJabatan;
    if (jenjangJabatanId) jabatan.jenjangJabatanId = jenjangJabatanId;
    if (Object.keys(jabatan).length > 0) where.jabatan = jabatan;
    if (satkerId) where.satkerId = satkerId;

    const { rows, total } = await paginate(
      this.prisma,
      (tx) => tx.formasiJabatan,
      {
        page,
        limit,
        where,
        include: SERTAKAN_JABATAN,
        orderBy: { jabatan: { nama: "asc" } },
        isolationLevel: "RepeatableRead",
      }
    );

    // `paginate` sengaja longgar tipenya (lihat helper); include di atas yang
    // menjamin relasi `jabatan` ikut terbawa.
    return { data: (rows as FormasiJabatanRow[]).map(mapToEntity), total };
  }

  async create(dto: CreateFormasiJabatanDTO): Promise<FormasiJabatan> {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.formasiJabatan.create({
        data: { ...dto },
        include: SERTAKAN_JABATAN,
      })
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
      include: SERTAKAN_JABATAN,
    });
    return mapToEntity(raw);
  }

  /**
   * Soft delete — kursi tetap ada untuk relasi historis, hanya `deletedAt`
   * diisi. Kursi kepala satker diturunkan dari flag katalog, jadi menghapus
   * formasi kepala membuat turunan itu `null` dan penetapan kepala ditolak
   * sampai formasinya ada lagi (sengaja — akses data tidak dicabut senyap).
   */
  async delete(id: string): Promise<void> {
    await this.prisma.formasiJabatan.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
