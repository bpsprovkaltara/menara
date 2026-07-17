import {
  IPegawaiRepository,
  PegawaiFilter,
  CreatePegawaiDTO,
  UpdatePegawaiDTO,
} from "@/core/repositories/IPegawaiRepository";
import { Pegawai } from "@/core/entities/Pegawai";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import { ChangeAction, Prisma } from "@/generated/prisma/client";
import { recordPegawaiChange } from "@/core/services/pegawai-change-log";
import type { PrismaClient } from "@/generated/prisma/client";

/** Bentuk baris `pegawai` yang dikembalikan Prisma (semua kolom skalar). */
type PegawaiRow = Awaited<ReturnType<PrismaClient["pegawai"]["findFirstOrThrow"]>>;

function mapToEntity(raw: PegawaiRow): Pegawai {
  return Pegawai.reconstitute({
    id: raw.id,
    kinaraUserId: raw.kinaraUserId,
    unitKerjaId: raw.unitKerjaId,
    atasanId: raw.atasanId,
    nip: raw.nip,
    nipBps: raw.nipBps,
    namaLengkap: raw.namaLengkap,
    email: raw.email,
    nomorHp: raw.nomorHp,
    username: raw.username,
    jabatan: raw.jabatan,
    jabatanPenugasan: raw.jabatanPenugasan,
    jenisJabatan: raw.jenisJabatan,
    jenjangJabatanId: raw.jenjangJabatanId,
    golongan: raw.golongan,
    golonganId: raw.golonganId,
    eselon: raw.eselon,
    role: raw.role,
    status: raw.status,
    statusKepegawaian: raw.statusKepegawaian,
    tempatLahir: raw.tempatLahir,
    tanggalLahir: raw.tanggalLahir,
    jenisKelamin: raw.jenisKelamin,
    agama: raw.agama,
    alamatAsal: raw.alamatAsal,
    pendidikanTerakhir: raw.pendidikanTerakhir,
    tglIjazah: raw.tglIjazah,
    tmtCpns: raw.tmtCpns,
    tmtGolongan: raw.tmtGolongan,
    tmtJabatan: raw.tmtJabatan,
    tanggalMasuk: raw.tanggalMasuk,
    foto: raw.foto,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    deletedAt: raw.deletedAt,
  });
}

export class PrismaPegawaiRepository implements IPegawaiRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<Pegawai | null> {
    const raw = await this.prisma.pegawai.findFirst({
      where: { id, deletedAt: null },
    });
    return raw ? mapToEntity(raw) : null;
  }

  async findByNip(nip: string): Promise<Pegawai | null> {
    const raw = await this.prisma.pegawai.findFirst({
      where: { nip, deletedAt: null },
    });
    return raw ? mapToEntity(raw) : null;
  }

  async findByKinaraUserId(kinaraUserId: string): Promise<Pegawai | null> {
    const raw = await this.prisma.pegawai.findFirst({
      where: { kinaraUserId, deletedAt: null },
    });
    return raw ? mapToEntity(raw) : null;
  }

  async findByIds(ids: string[]): Promise<Pegawai[]> {
    const rows = await this.prisma.pegawai.findMany({
      where: { id: { in: ids }, deletedAt: null },
    });
    return rows.map(mapToEntity);
  }

  async findAll(
    filter: PegawaiFilter
  ): Promise<{ data: Pegawai[]; total: number }> {
    const {
      search,
      unitKerjaId,
      unitKerjaIds,
      atasanId,
      status,
      jenisJabatan,
      jenjangJabatanId,
      statusKepegawaian,
      jenisKelamin,
      role,
      page = 1,
      limit = 20,
    } = filter;
    const skip = (page - 1) * limit;

    const where: Prisma.PegawaiWhereInput = { deletedAt: null };

    if (search) {
      where.OR = [
        { namaLengkap: { contains: search, mode: "insensitive" } },
        { nip: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { jabatan: { contains: search, mode: "insensitive" } },
      ];
    }

    if (unitKerjaId) where.unitKerjaId = unitKerjaId;
    if (unitKerjaIds) where.unitKerjaId = { in: unitKerjaIds };
    if (atasanId) where.atasanId = atasanId;
    if (status) where.status = status;
    if (jenisJabatan) where.jenisJabatan = jenisJabatan;
    if (jenjangJabatanId) where.jenjangJabatanId = jenjangJabatanId;
    if (statusKepegawaian) where.statusKepegawaian = statusKepegawaian;
    if (jenisKelamin) where.jenisKelamin = jenisKelamin;
    if (role) where.role = role;

    const [data, total] = await this.prisma.$transaction(async (tx) => {
      const data = await tx.pegawai.findMany({
        where,
        skip,
        take: limit,
        orderBy: { namaLengkap: "asc" },
      });
      const total = await tx.pegawai.count({ where });
      return [data, total] as const;
    }, { isolationLevel: "RepeatableRead" });

    return { data: data.map(mapToEntity), total };
  }

  async create(dto: CreatePegawaiDTO): Promise<Pegawai> {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.$transaction(async (tx) => {
        const row = await tx.pegawai.create({ data: { ...dto } });
        await recordPegawaiChange(tx, row, ChangeAction.UPSERT, "crud-api");
        return row;
      })
    );
    return mapToEntity(raw);
  }

  async update(id: string, dto: UpdatePegawaiDTO): Promise<Pegawai> {
    const raw = await this.prisma.$transaction(async (tx) => {
      const row = await tx.pegawai.update({
        where: { id },
        data: { ...dto },
      });
      await recordPegawaiChange(tx, row, ChangeAction.UPSERT, "crud-api");
      return row;
    });
    return mapToEntity(raw);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const row = await tx.pegawai.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
      await recordPegawaiChange(tx, row, ChangeAction.DELETE, "crud-api");
    });
  }
}
