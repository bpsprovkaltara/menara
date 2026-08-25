/**
 * Modul: Use case: TambahkanAnggotaTim
 * Tanggung jawab: Menambah anggota tim; untuk jenis PRIMARY ini juga aksi
 * "pindah tim utama" — satu transaksi menutup baris PRIMARY aktif lama
 * (tglSelesai = tanggalEfektif - 1 hari), membuka baris baru, dan mencatat
 * audit log di transaksi yang sama. Baris SECONDARY pegawai tidak disentuh.
 *
 * Aturan (spec §5.3):
 * - tim/pegawai non-deleted wajib; pegawai harus AKTIF;
 * - PRIMARY wajib dalam subtree unit kerja tim; SECONDARY boleh lintas satker;
 * - ketua wajib dari PRIMARY (keputusan #6);
 * - satu keanggotaan aktif per pegawai+tim (ConflictError bila sudah ada);
 * - tanggalEfektif harus setelah tglMulai PRIMARY aktif yang ditutup;
 * - satu ketua aktif per tim (ConflictError).
 *
 * ruling P-1: close+create+audit dalam SATU prisma.$transaction.
 */

import { StatusPegawai, type PrismaClient } from "@/generated/prisma/client";
import { KeanggotaanTim } from "@/core/entities/KeanggotaanTim";
import { ConflictError, NotFoundError, ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { recordAuditLog } from "@/core/services/audit-log";
import { kumpulkanSubtreeUnit } from "@/shared/lib/kepala-scope";

export interface TambahkanAnggotaTimInput {
  timKerjaId: string;
  pegawaiId: string;
  peran: "KETUA" | "WAKIL" | "ANGGOTA";
  jenis: "PRIMARY" | "SECONDARY";
  tanggalEfektif: Date;
  keterangan?: string | null;
  actorId?: string | null;
}

/** Tambah/mundur hari di UTC midnight — konsisten dgn effectiveOnDate. */
function tambahHari(tanggal: Date, deltaHari: number): Date {
  const t = new Date(tanggal.getTime());
  t.setUTCDate(t.getUTCDate() + deltaHari);
  return t;
}

type CreatedRow = {
  id: string;
  timKerjaId: string;
  pegawaiId: string;
  peran: "KETUA" | "WAKIL" | "ANGGOTA";
  jenis: "PRIMARY" | "SECONDARY";
  sumber: "MANUAL" | "PENGAJUAN" | "KIPAPP";
  tglMulai: Date;
  tglSelesai: Date | null;
  keterangan: string | null;
  createdAt: Date;
  updatedAt: Date;
};

function mapToEntity(raw: CreatedRow): KeanggotaanTim {
  return KeanggotaanTim.reconstitute({
    id: raw.id,
    timKerjaId: raw.timKerjaId,
    pegawaiId: raw.pegawaiId,
    peran: raw.peran,
    jenis: raw.jenis,
    sumber: raw.sumber,
    tglMulai: raw.tglMulai,
    tglSelesai: raw.tglSelesai,
    keterangan: raw.keterangan,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  });
}

export class TambahkanAnggotaTim {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(
    input: TambahkanAnggotaTimInput,
  ): Promise<Result<KeanggotaanTim, DomainError>> {
    // 1. tim
    const tim = await this.prisma.timKerja.findFirst({
      where: { id: input.timKerjaId, deletedAt: null },
      select: { id: true, unitKerjaId: true, fungsiTimId: true, nama: true },
    });
    if (!tim) return err(new NotFoundError("Tim tidak ditemukan"));

    // 2. pegawai
    const pegawai = await this.prisma.pegawai.findFirst({
      where: { id: input.pegawaiId, deletedAt: null },
      select: { id: true, unitKerjaId: true, status: true, namaLengkap: true },
    });
    if (!pegawai) return err(new NotFoundError("Pegawai tidak ditemukan"));

    // 3. status aktif
    if (pegawai.status !== StatusPegawai.AKTIF) {
      return err(
        new ValidationError("Hanya pegawai aktif yang dapat ditambahkan ke tim"),
      );
    }

    // 4. satker — PRIMARY wajib dalam subtree unit tim
    if (input.jenis === "PRIMARY") {
      const units = await this.prisma.unitKerja.findMany({
        where: { deletedAt: null },
        select: { id: true, parentId: true },
      });
      const subtree = new Set(kumpulkanSubtreeUnit(units, tim.unitKerjaId));
      subtree.add(tim.unitKerjaId);
      if (!subtree.has(pegawai.unitKerjaId)) {
        return err(
          new ValidationError("Keanggotaan utama lintas satker tidak diizinkan"),
        );
      }
    }

    // 5. ketua harus dari PRIMARY (keputusan #6)
    if (input.peran === "KETUA" && input.jenis !== "PRIMARY") {
      return err(new ValidationError("Ketua tim harus keanggotaan utama"));
    }

    // 6. sudah anggota aktif tim ini → ConflictError (no-op eksplisit)
    const existing = await this.prisma.keanggotaanTim.findFirst({
      where: {
        timKerjaId: input.timKerjaId,
        pegawaiId: input.pegawaiId,
        tglSelesai: null,
      },
      select: { id: true },
    });
    if (existing) {
      return err(new ConflictError("Pegawai sudah menjadi anggota tim ini"));
    }

    // 7. PRIMARY aktif existing untuk pindah tim
    let primaryAktif: { id: string; tglMulai: Date } | null = null;
    if (input.jenis === "PRIMARY") {
      primaryAktif = await this.prisma.keanggotaanTim.findFirst({
        where: { pegawaiId: input.pegawaiId, jenis: "PRIMARY", tglSelesai: null },
        select: { id: true, tglMulai: true },
      });
      if (primaryAktif) {
        if (input.tanggalEfektif <= primaryAktif.tglMulai) {
          return err(
            new ValidationError(
              "Tanggal efektif harus setelah tanggal mulai keanggotaan utama aktif",
            ),
          );
        }
      }
    }

    // 8. ketua ganda → ConflictError
    if (input.peran === "KETUA") {
      const ketuaAktif = await this.prisma.keanggotaanTim.findFirst({
        where: { timKerjaId: input.timKerjaId, peran: "KETUA", tglSelesai: null },
        select: { id: true },
      });
      if (ketuaAktif) {
        return err(new ConflictError("Tim sudah memiliki ketua aktif"));
      }
    }

    // 9-10. SATU transaksi: tutup lama + buka baru + kedua audit (ruling P-1)
    const tglTutup = primaryAktif ? tambahHari(input.tanggalEfektif, -1) : null;
    const created = await this.prisma.$transaction(async (tx) => {
      if (primaryAktif && tglTutup) {
        await tx.keanggotaanTim.update({
          where: { id: primaryAktif.id },
          data: { tglSelesai: tglTutup },
        });
        await recordAuditLog(tx, {
          entity: "keanggotaan_tim",
          entityId: primaryAktif.id,
          action: "UPDATE",
          actorId: input.actorId ?? null,
          before: { tglSelesai: null },
          after: { tglSelesai: tglTutup },
          catatan: "Keanggotaan utama ditutup karena pindah tim",
        });
      }
      const row = await tx.keanggotaanTim.create({
        data: {
          timKerjaId: input.timKerjaId,
          pegawaiId: input.pegawaiId,
          peran: input.peran,
          jenis: input.jenis,
          sumber: "MANUAL",
          tglMulai: input.tanggalEfektif,
          keterangan: input.keterangan ?? null,
        },
      });
      await recordAuditLog(tx, {
        entity: "keanggotaan_tim",
        entityId: row.id,
        action: "CREATE",
        actorId: input.actorId ?? null,
        after: {
          timKerjaId: input.timKerjaId,
          pegawaiId: input.pegawaiId,
          peran: input.peran,
          jenis: input.jenis,
          tglMulai: input.tanggalEfektif,
        },
        catatan: "Anggota ditambahkan ke tim",
      });
      return row;
    });

    return ok(mapToEntity(created));
  }
}
