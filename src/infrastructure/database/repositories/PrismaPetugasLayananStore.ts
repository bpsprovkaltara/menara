/**
 * Modul: PrismaPetugasLayananStore
 * Tanggung jawab: Implementasi port IPetugasLayananStore — daftar petugas
 * layanan per satker. Penulisan, pemeriksaan masa bertumpuk, dan audit log
 * berada dalam satu transaksi.
 */

import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import type {
  IPetugasLayananStore,
  OpsiPetugasLayanan,
  PetugasLayananRow,
  TetapkanPetugasInput,
} from "@/core/repositories/IPetugasLayananStore";
import { ConflictError, NotFoundError } from "@/core/errors/domain-error";
import { recordAuditLog } from "@/core/services/audit-log";
import { masaBertumpuk } from "@/core/services/petugas-layanan";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";

const INCLUDE = {
  satker: { select: { name: true } },
  pegawai: { select: { namaLengkap: true } },
  ditetapkanOleh: { select: { name: true } },
} satisfies Prisma.PetugasLayananInclude;

type Baris = Prisma.PetugasLayananGetPayload<{ include: typeof INCLUDE }>;

function toRow(b: Baris): PetugasLayananRow {
  return {
    id: b.id,
    satkerId: b.satkerId,
    satkerNama: b.satker.name,
    pegawaiId: b.pegawaiId,
    pegawaiNama: b.pegawai.namaLengkap,
    tanggalMulai: b.tanggalMulai,
    tanggalSelesai: b.tanggalSelesai,
    ditetapkanOlehId: b.ditetapkanOlehId,
    ditetapkanOlehNama: b.ditetapkanOleh?.name ?? null,
    ditetapkanPada: b.ditetapkanPada,
  };
}

const auditSnapshot = (r: PetugasLayananRow) => ({
  satkerId: r.satkerId,
  pegawaiId: r.pegawaiId,
  tanggalMulai: r.tanggalMulai.toISOString().slice(0, 10),
  tanggalSelesai: r.tanggalSelesai?.toISOString().slice(0, 10) ?? null,
});

export class PrismaPetugasLayananStore implements IPetugasLayananStore {
  constructor(private readonly prisma: PrismaClient) {}

  async list(): Promise<PetugasLayananRow[]> {
    const rows = await this.prisma.petugasLayanan.findMany({
      include: INCLUDE,
      orderBy: [{ satker: { name: "asc" } }, { tanggalMulai: "desc" }, { ditetapkanPada: "desc" }],
    });
    return rows.map(toRow);
  }

  async listOpsi(): Promise<OpsiPetugasLayanan> {
    const satker = await this.prisma.unitKerja.findMany({
      where: { deletedAt: null, jenisSatker: { not: null } },
      select: { id: true, name: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
    const pegawai = await this.prisma.pegawai.findMany({
      where: { deletedAt: null, status: "AKTIF", unitKerjaId: { in: satker.map((s) => s.id) } },
      select: { id: true, namaLengkap: true, unitKerjaId: true },
      orderBy: { namaLengkap: "asc" },
    });
    return {
      satker: satker.map((s) => ({ id: s.id, nama: s.name })),
      pegawai: pegawai.map((p) => ({ id: p.id, nama: p.namaLengkap, satkerId: p.unitKerjaId })),
    };
  }

  findSatkerAktif(satkerId: string) {
    return this.prisma.unitKerja.findFirst({
      // Satker = unit ber-jenisSatker; Bagian/Subbagian bukan satker.
      where: { id: satkerId, deletedAt: null, jenisSatker: { not: null } },
      select: { id: true },
    });
  }

  findPegawai(pegawaiId: string) {
    return this.prisma.pegawai.findFirst({
      where: { id: pegawaiId, deletedAt: null },
      select: { id: true, namaLengkap: true, status: true, unitKerjaId: true },
    });
  }

  async findById(id: string): Promise<PetugasLayananRow | null> {
    const b = await this.prisma.petugasLayanan.findUnique({ where: { id }, include: INCLUDE });
    return b ? toRow(b) : null;
  }

  async tetapkanDenganAudit(input: TetapkanPetugasInput): Promise<PetugasLayananRow> {
    return withPrismaErrorMapping(() =>
      this.prisma.$transaction(async (tx) => {
        // Kunci per pasangan satker+pegawai: dua penetapan serempak berurutan, bukan lolos bersama.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`petugas_layanan:${input.satkerId}:${input.pegawaiId}`}))`;
        const ada = await tx.petugasLayanan.findMany({
          where: { satkerId: input.satkerId, pegawaiId: input.pegawaiId },
          select: { tanggalMulai: true, tanggalSelesai: true },
        });
        const baru = { mulai: input.tanggalMulai, selesai: input.tanggalSelesai };
        if (ada.some((a) => masaBertumpuk({ mulai: a.tanggalMulai, selesai: a.tanggalSelesai }, baru))) {
          throw new ConflictError("Pegawai ini sudah menjadi petugas satker ini pada masa tersebut.");
        }
        const dibuat = await tx.petugasLayanan.create({
          data: {
            satkerId: input.satkerId,
            pegawaiId: input.pegawaiId,
            tanggalMulai: input.tanggalMulai,
            tanggalSelesai: input.tanggalSelesai,
            ditetapkanOlehId: input.actorId,
          },
          include: INCLUDE,
        });
        const row = toRow(dibuat);
        await recordAuditLog(tx, {
          entity: "petugas_layanan",
          entityId: row.id,
          action: "CREATE",
          actorId: input.actorId,
          after: auditSnapshot(row),
          catatan: "Petugas layanan ditetapkan.",
        });
        return row;
      })
    );
  }

  async akhiriDenganAudit(
    id: string,
    tanggalSelesai: Date,
    actorId: string | null
  ): Promise<PetugasLayananRow> {
    return withPrismaErrorMapping(() =>
      this.prisma.$transaction(async (tx) => {
        // Hanya baris yang masih terbuka: updateMany mencegah dua pengakhiran serempak menimpa.
        const { count } = await tx.petugasLayanan.updateMany({
          where: { id, tanggalSelesai: null },
          data: { tanggalSelesai },
        });
        const sesudah = await tx.petugasLayanan.findUnique({ where: { id }, include: INCLUDE });
        if (!sesudah) throw new NotFoundError(`Petugas layanan "${id}" tidak ditemukan.`);
        if (count === 0) throw new ConflictError("Penetapan ini sudah berakhir.");
        const row = toRow(sesudah);
        await recordAuditLog(tx, {
          entity: "petugas_layanan",
          entityId: id,
          action: "UPDATE",
          actorId,
          before: { ...auditSnapshot(row), tanggalSelesai: null },
          after: auditSnapshot(row),
          catatan: "Penetapan petugas layanan diakhiri.",
        });
        return row;
      })
    );
  }
}
