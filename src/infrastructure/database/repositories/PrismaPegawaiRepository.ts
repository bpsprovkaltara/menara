import { prisma } from "@/infrastructure/database/prisma/client";
import {
  IPegawaiRepository,
  PegawaiFilter,
  CreatePegawaiDTO,
  UpdatePegawaiDTO,
} from "@/core/repositories/IPegawaiRepository";
import { Pegawai } from "@/core/entities/Pegawai";
import { Prisma } from "@/generated/prisma/client";

function mapToEntity(raw: {
  id: string;
  kinaraUserId: string;
  unitKerjaId: string;
  atasanId: string | null;
  nip: string;
  nipBps: string | null;
  namaLengkap: string;
  email: string;
  nomorHp: string | null;
  jabatan: string;
  jenisJabatan: import("@/generated/prisma/client").JenisJabatan;
  golongan: string;
  eselon: string | null;
  role: import("@/generated/prisma/client").OrganizationRole;
  status: import("@/generated/prisma/client").StatusPegawai;
  tanggalMasuk: Date;
  foto: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}): Pegawai {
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
    jabatan: raw.jabatan,
    jenisJabatan: raw.jenisJabatan,
    golongan: raw.golongan,
    eselon: raw.eselon,
    role: raw.role,
    status: raw.status,
    tanggalMasuk: raw.tanggalMasuk,
    foto: raw.foto,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    deletedAt: raw.deletedAt,
  });
}

export class PrismaPegawaiRepository implements IPegawaiRepository {
  async findById(id: string): Promise<Pegawai | null> {
    const raw = await prisma.pegawai.findFirst({
      where: { id, deletedAt: null },
    });
    if (!raw) return null;
    return mapToEntity(raw);
  }

  async findByNip(nip: string): Promise<Pegawai | null> {
    const raw = await prisma.pegawai.findFirst({
      where: { nip, deletedAt: null },
    });
    if (!raw) return null;
    return mapToEntity(raw);
  }

  async findByKinaraUserId(kinaraUserId: string): Promise<Pegawai | null> {
    const raw = await prisma.pegawai.findFirst({
      where: { kinaraUserId, deletedAt: null },
    });
    if (!raw) return null;
    return mapToEntity(raw);
  }

  async findByIds(ids: string[]): Promise<Pegawai[]> {
    const rows = await prisma.pegawai.findMany({
      where: { id: { in: ids }, deletedAt: null },
    });
    return rows.map(mapToEntity);
  }

  async findAll(filter: PegawaiFilter): Promise<{ data: Pegawai[]; total: number }> {
    const { search, unitKerjaId, atasanId, status, jenisJabatan, role, page = 1, limit = 20 } = filter;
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
    if (atasanId) where.atasanId = atasanId;
    if (status) where.status = status;
    if (jenisJabatan) where.jenisJabatan = jenisJabatan;
    if (role) where.role = role;

    const [data, total] = await prisma.$transaction([
      prisma.pegawai.findMany({
        where,
        skip,
        take: limit,
        orderBy: { namaLengkap: "asc" },
      }),
      prisma.pegawai.count({ where }),
    ]);

    return { data: data.map(mapToEntity), total };
  }

  async create(dto: CreatePegawaiDTO): Promise<Pegawai> {
    const raw = await prisma.pegawai.create({
      data: {
        id: dto.id,
        kinaraUserId: dto.kinaraUserId,
        unitKerjaId: dto.unitKerjaId,
        atasanId: dto.atasanId ?? null,
        nip: dto.nip,
        nipBps: dto.nipBps ?? null,
        namaLengkap: dto.namaLengkap,
        email: dto.email,
        nomorHp: dto.nomorHp ?? null,
        jabatan: dto.jabatan,
        jenisJabatan: dto.jenisJabatan,
        golongan: dto.golongan,
        eselon: dto.eselon ?? null,
        role: dto.role,
        status: dto.status,
        tanggalMasuk: dto.tanggalMasuk,
        foto: dto.foto ?? null,
      },
    });
    return mapToEntity(raw);
  }

  async update(id: string, dto: UpdatePegawaiDTO): Promise<Pegawai> {
    const raw = await prisma.pegawai.update({
      where: { id },
      data: {
        ...(dto.unitKerjaId !== undefined && { unitKerjaId: dto.unitKerjaId }),
        ...(dto.atasanId !== undefined && { atasanId: dto.atasanId }),
        ...(dto.nipBps !== undefined && { nipBps: dto.nipBps }),
        ...(dto.namaLengkap !== undefined && { namaLengkap: dto.namaLengkap }),
        ...(dto.email !== undefined && { email: dto.email }),
        ...(dto.nomorHp !== undefined && { nomorHp: dto.nomorHp }),
        ...(dto.jabatan !== undefined && { jabatan: dto.jabatan }),
        ...(dto.jenisJabatan !== undefined && { jenisJabatan: dto.jenisJabatan }),
        ...(dto.golongan !== undefined && { golongan: dto.golongan }),
        ...(dto.eselon !== undefined && { eselon: dto.eselon }),
        ...(dto.role !== undefined && { role: dto.role }),
        ...(dto.status !== undefined && { status: dto.status }),
        ...(dto.tanggalMasuk !== undefined && { tanggalMasuk: dto.tanggalMasuk }),
        ...(dto.foto !== undefined && { foto: dto.foto }),
      },
    });
    return mapToEntity(raw);
  }

  async delete(id: string): Promise<void> {
    await prisma.pegawai.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
