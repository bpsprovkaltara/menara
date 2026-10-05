import {
  ITiketRepository,
  TiketFilter,
  CreateTiketDTO,
  UpdateTiketDTO,
} from "@/core/repositories/ITiketRepository";
import { Tiket } from "@/core/entities/Tiket";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import { paginate } from "@/infrastructure/database/prisma/paginate";
import {
  KategoriTiket,
  StatusTiket,
  JenisPengajuanKepegawaian,
  Prisma,
  type PrismaClient,
} from "@/generated/prisma/client";

function getPembuatNama(pembuat: unknown, fallbackId: string): string {
  if (!pembuat || typeof pembuat !== "object") return fallbackId;
  const data = pembuat as Record<string, unknown>;
  for (const key of ["namaLengkap", "name", "nama", "fullName", "displayName", "username"]) {
    const value = data[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return fallbackId;
}

function mapToEntity(raw: {
  id: string;
  kode: string;
  pembuatId: string;
  pembuat?: unknown;
  kategori: KategoriTiket;
  jenisPengajuan: JenisPengajuanKepegawaian | null;
  judul: string;
  deskripsi: string;
  status: StatusTiket;
  ditanganiOlehId: string | null;
  createdAt: Date;
  updatedAt: Date;
}): Tiket {
  return Tiket.reconstitute({
    id: raw.id,
    kode: raw.kode,
    pembuatId: raw.pembuatId,
    pembuatNama: getPembuatNama(raw.pembuat, raw.pembuatId),
    kategori: raw.kategori,
    jenisPengajuan: raw.jenisPengajuan,
    judul: raw.judul,
    deskripsi: raw.deskripsi,
    status: raw.status,
    ditanganiOlehId: raw.ditanganiOlehId,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  });
}

export class PrismaTiketRepository implements ITiketRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<Tiket | null> {
    const raw = await this.prisma.tiket.findFirst({
      where: { id, deletedAt: null },
      include: { pembuat: true },
    });
    if (!raw) return null;
    return mapToEntity(raw);
  }

  async findByKode(kode: string): Promise<Tiket | null> {
    const raw = await this.prisma.tiket.findFirst({
      where: { kode, deletedAt: null },
      include: { pembuat: true },
    });
    if (!raw) return null;
    return mapToEntity(raw);
  }

  async findAll(filter: TiketFilter): Promise<{ data: Tiket[]; total: number }> {
    const { pembuatId, kategori, status, excludeKategori, page, limit } = filter;

    const where: Prisma.TiketWhereInput = { deletedAt: null };
    if (pembuatId) where.pembuatId = pembuatId;
    if (kategori) where.kategori = kategori;
    if (status) where.status = status;
    if (excludeKategori && excludeKategori.length > 0) {
      where.kategori = { notIn: excludeKategori };
    }

    const { rows, total } = await paginate(
      this.prisma,
      (tx) => tx.tiket,
      {
        page,
        limit,
        where,
        orderBy: { createdAt: "desc" },
        isolationLevel: "RepeatableRead",
        include: { pembuat: true },
      }
    );

    return { data: rows.map(mapToEntity), total };
  }

  async countByYear(year: number): Promise<number> {
    return this.prisma.tiket.count({
      where: {
        createdAt: {
          gte: new Date(`${year}-01-01T00:00:00.000Z`),
          lt: new Date(`${year + 1}-01-01T00:00:00.000Z`),
        },
      },
    });
  }

  async create(dto: CreateTiketDTO): Promise<Tiket> {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.tiket.create({
        data: {
          id: dto.id,
          kode: dto.kode,
          pembuatId: dto.pembuatId,
          kategori: dto.kategori,
          jenisPengajuan: dto.jenisPengajuan ?? null,
          judul: dto.judul,
          deskripsi: dto.deskripsi,
        },
        include: { pembuat: true },
      })
    );
    return mapToEntity(raw);
  }

  async update(id: string, dto: UpdateTiketDTO): Promise<Tiket> {
    const raw = await this.prisma.tiket.update({
      where: { id },
      data: {
        ...(dto.status !== undefined && { status: dto.status }),
        ...(dto.ditanganiOlehId !== undefined && {
          ditanganiOlehId: dto.ditanganiOlehId,
        }),
      },
      include: { pembuat: true },
    });
    return mapToEntity(raw);
  }
}
