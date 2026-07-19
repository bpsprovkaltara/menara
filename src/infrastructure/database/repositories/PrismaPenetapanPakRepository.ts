import {
  IPenetapanPakRepository,
  PenetapanPakFilter,
  CreatePenetapanPakDTO,
  UpdatePenetapanPakDTO,
} from "@/core/repositories/IPenetapanPakRepository";
import { PenetapanPak } from "@/core/entities/PenetapanPak";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import { Prisma } from "@/generated/prisma/client";
import type { PrismaClient } from "@/generated/prisma/client";

/** Bentuk baris `penetapan_pak` yang dikembalikan Prisma. */
type PenetapanPakRow = Awaited<
  ReturnType<PrismaClient["penetapanPak"]["findFirstOrThrow"]>
>;

function mapToEntity(raw: PenetapanPakRow): PenetapanPak {
  return PenetapanPak.reconstitute({
    id: raw.id,
    pegawaiId: raw.pegawaiId,
    golonganId: raw.golonganId,
    tanggalPak: raw.tanggalPak,
    periodeAkhir: raw.periodeAkhir,
    nilaiAkKumulatif: raw.nilaiAkKumulatif,
    targetAkSnapshot: raw.targetAkSnapshot,
    basisAk: raw.basisAk,
    sumberData: raw.sumberData,
    pegawaiNipSnapshot: raw.pegawaiNipSnapshot,
    pegawaiNamaSnapshot: raw.pegawaiNamaSnapshot,
    jenjangNamaSnapshot: raw.jenjangNamaSnapshot,
    golonganKodeSnapshot: raw.golonganKodeSnapshot,
    koefisienTahunanSnapshot: raw.koefisienTahunanSnapshot,
    akFungsionalGabunganSnapshot: raw.akFungsionalGabunganSnapshot,
    sourceSheet: raw.sourceSheet,
    sourceRow: raw.sourceRow,
    nilaiPakLama: raw.nilaiPakLama,
    nilaiAkIntegrasi: raw.nilaiAkIntegrasi,
    bahanDinilai: raw.bahanDinilai,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  });
}

export class PrismaPenetapanPakRepository implements IPenetapanPakRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<PenetapanPak | null> {
    const raw = await this.prisma.penetapanPak.findUnique({ where: { id } });
    return raw ? mapToEntity(raw) : null;
  }

  async findAll(
    filter: PenetapanPakFilter
  ): Promise<{ data: PenetapanPak[]; total: number }> {
    const { pegawaiId, page = 1, limit = 20 } = filter;
    const skip = (page - 1) * limit;

    const where: Prisma.PenetapanPakWhereInput = {};
    if (pegawaiId) where.pegawaiId = pegawaiId;

    const [data, total] = await this.prisma.$transaction(async (tx) => {
      const data = await tx.penetapanPak.findMany({
        where,
        skip,
        take: limit,
        orderBy: { tanggalPak: "desc" },
      });
      const total = await tx.penetapanPak.count({ where });
      return [data, total] as const;
    }, { isolationLevel: "RepeatableRead" });

    return { data: data.map(mapToEntity), total };
  }

  async create(dto: CreatePenetapanPakDTO): Promise<PenetapanPak> {
    const pegawai = await this.prisma.pegawai.findUniqueOrThrow({
      where: { id: dto.pegawaiId },
      include: { jenjangJabatan: true, golonganRef: true },
    });
    const golongan = dto.golonganId
      ? await this.prisma.golongan.findUnique({ where: { id: dto.golonganId } })
      : pegawai.golonganRef;
    const akFungsional =
      pegawai.jenjangJabatan && golongan
        ? await this.prisma.akFungsional.findFirst({
            where: {
              jenjang: { equals: pegawai.jenjangJabatan.nama, mode: "insensitive" },
              golongan: { equals: golongan.kode, mode: "insensitive" },
            },
          })
        : null;
    const nilaiAkKumulatif = dto.nilaiPakLama + dto.nilaiAkIntegrasi;

    const raw = await withPrismaErrorMapping(() =>
      this.prisma.penetapanPak.create({
        data: {
          ...dto,
          periodeAkhir: dto.tanggalPak,
          nilaiAkKumulatif,
          targetAkSnapshot: akFungsional?.batasAtas ?? golongan?.batasAtas ?? null,
          basisAk: "ABSOLUT",
          sumberData: "MANUAL",
          pegawaiNipSnapshot: pegawai.nip,
          pegawaiNamaSnapshot: pegawai.namaLengkap,
          jenjangJabatanId: pegawai.jenjangJabatanId,
          jenjangNamaSnapshot: pegawai.jenjangJabatan?.nama ?? null,
          golonganKodeSnapshot: golongan?.kode ?? pegawai.golongan,
          koefisienTahunanSnapshot:
            pegawai.jenjangJabatan?.koefisienTahunan ?? null,
          akFungsionalId: akFungsional?.id ?? null,
          akFungsionalGabunganSnapshot: akFungsional?.gabungan ?? null,
        },
      })
    );
    return mapToEntity(raw);
  }

  async update(
    id: string,
    dto: UpdatePenetapanPakDTO
  ): Promise<PenetapanPak> {
    const existing = await this.prisma.penetapanPak.findUniqueOrThrow({
      where: { id },
    });
    const nilaiPakLama = dto.nilaiPakLama ?? existing.nilaiPakLama;
    const nilaiAkIntegrasi =
      dto.nilaiAkIntegrasi ?? existing.nilaiAkIntegrasi;
    const selectedGolongan =
      dto.golonganId === undefined
        ? null
        : dto.golonganId
          ? await this.prisma.golongan.findUnique({
              where: { id: dto.golonganId },
            })
          : null;
    const raw = await this.prisma.penetapanPak.update({
      where: { id },
      data: {
        ...(dto.golonganId !== undefined && { golonganId: dto.golonganId }),
        ...(dto.golonganId !== undefined && selectedGolongan && {
          golonganKodeSnapshot: selectedGolongan.kode,
          targetAkSnapshot: selectedGolongan.batasAtas,
        }),
        ...(dto.tanggalPak !== undefined && { tanggalPak: dto.tanggalPak }),
        ...(dto.tanggalPak !== undefined && { periodeAkhir: dto.tanggalPak }),
        ...(dto.nilaiPakLama !== undefined && {
          nilaiPakLama: dto.nilaiPakLama,
        }),
        ...(dto.nilaiAkIntegrasi !== undefined && {
          nilaiAkIntegrasi: dto.nilaiAkIntegrasi,
        }),
        ...((dto.nilaiPakLama !== undefined ||
          dto.nilaiAkIntegrasi !== undefined) && {
          nilaiAkKumulatif: nilaiPakLama + nilaiAkIntegrasi,
        }),
        ...(dto.bahanDinilai !== undefined && {
          bahanDinilai: dto.bahanDinilai,
        }),
      },
    });
    return mapToEntity(raw);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.penetapanPak.delete({ where: { id } });
  }
}
