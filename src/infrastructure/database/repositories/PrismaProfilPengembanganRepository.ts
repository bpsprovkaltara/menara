import { randomUUID } from "crypto";
import { prisma } from "@/infrastructure/database/prisma/client";
import {
  IProfilPengembanganRepository,
  SetProfilPengembanganDTO,
} from "@/core/repositories/IProfilPengembanganRepository";
import { ProfilPengembangan } from "@/core/entities/ProfilPengembangan";

/** Bentuk baris `profil_pengembangan` yang dikembalikan Prisma. */
type ProfilPengembanganRow = Awaited<
  ReturnType<typeof prisma.profilPengembangan.findFirstOrThrow>
>;

function mapToEntity(raw: ProfilPengembanganRow): ProfilPengembangan {
  return ProfilPengembangan.reconstitute({
    id: raw.id,
    pegawaiId: raw.pegawaiId,
    statusPasangan: raw.statusPasangan,
    statusOrangTua: raw.statusOrangTua,
    pengalamanKetuaTim: raw.pengalamanKetuaTim,
    pengelolaAnggaran: raw.pengelolaAnggaran,
    agenPerubahan: raw.agenPerubahan,
    statusIst: raw.statusIst,
    statusTbIb: raw.statusTbIb,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  });
}

export class PrismaProfilPengembanganRepository
  implements IProfilPengembanganRepository
{
  async findByPegawaiId(
    pegawaiId: string
  ): Promise<ProfilPengembangan | null> {
    const raw = await prisma.profilPengembangan.findUnique({
      where: { pegawaiId },
    });
    return raw ? mapToEntity(raw) : null;
  }

  /** Upsert berdasarkan relasi 1-1 `pegawai_id`. */
  async upsert(dto: SetProfilPengembanganDTO): Promise<ProfilPengembangan> {
    const isi = {
      statusPasangan: dto.statusPasangan,
      statusOrangTua: dto.statusOrangTua,
      pengalamanKetuaTim: dto.pengalamanKetuaTim,
      pengelolaAnggaran: dto.pengelolaAnggaran,
      agenPerubahan: dto.agenPerubahan,
      statusIst: dto.statusIst,
      statusTbIb: dto.statusTbIb,
    };
    const raw = await prisma.profilPengembangan.upsert({
      where: { pegawaiId: dto.pegawaiId },
      create: { id: randomUUID(), pegawaiId: dto.pegawaiId, ...isi },
      update: isi,
    });
    return mapToEntity(raw);
  }
}
