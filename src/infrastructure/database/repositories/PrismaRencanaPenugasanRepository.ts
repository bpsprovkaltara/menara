import {
  IRencanaPenugasanRepository,
  RencanaPenugasanFilter,
  CreateRencanaPenugasanDTO,
  UpdateRencanaPenugasanDTO,
  RealisasiRencanaPenugasanInput,
  RealisasiRencanaPenugasanOutput,
} from "@/core/repositories/IRencanaPenugasanRepository";
import { RencanaPenugasan } from "@/core/entities/RencanaPenugasan";
import { ConflictError } from "@/core/errors/domain-error";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import { paginate } from "@/infrastructure/database/prisma/paginate";
import {
  BATAS_TRANSAKSI_PEGAWAI_MS,
  kunciTulisPegawai,
  recordPegawaiChange,
} from "@/core/services/pegawai-change-log";
import { ChangeAction, Prisma, StatusPegawai, StatusPengisian } from "@/generated/prisma/client";
import type { PrismaClient } from "@/generated/prisma/client";

/** Bentuk baris `rencana_penugasan` yang dikembalikan Prisma. */
type RencanaPenugasanRow = Awaited<
  ReturnType<PrismaClient["rencanaPenugasan"]["findFirstOrThrow"]>
>;

function mapToEntity(raw: RencanaPenugasanRow): RencanaPenugasan {
  return RencanaPenugasan.reconstitute({
    id: raw.id,
    tahun: raw.tahun,
    jenis: raw.jenis,
    pegawaiId: raw.pegawaiId,
    formasiJabatanId: raw.formasiJabatanId,
    periodeId: raw.periodeId,
    tanggalEfektif: raw.tanggalEfektif,
    jumlah: raw.jumlah,
    catatan: raw.catatan,
    createdById: raw.createdById,
    realisasiPada: raw.realisasiPada,
    realisasiPenugasanId: raw.realisasiPenugasanId,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    deletedAt: raw.deletedAt,
  });
}

export class PrismaRencanaPenugasanRepository
  implements IRencanaPenugasanRepository
{
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<RencanaPenugasan | null> {
    const raw = await this.prisma.rencanaPenugasan.findFirst({
      where: { id, deletedAt: null },
    });
    return raw ? mapToEntity(raw) : null;
  }

  async findAll(
    filter: RencanaPenugasanFilter
  ): Promise<{ data: RencanaPenugasan[]; total: number }> {
    const { jenis, satkerIds, periodeId, page, limit } = filter;

    const where: Prisma.RencanaPenugasanWhereInput = { deletedAt: null };
    if (jenis) where.jenis = jenis;
    if (periodeId) where.periodeId = periodeId;
    // Aturan satu ujung: baris terlihat kalau formasi.satkerId ATAU
    // pegawai.unitKerjaId ada di scope. Baris tanpa salah satu relasi
    // (mis. PEGAWAI_BARU tanpa pegawai) otomatis gugur dari sisi itu karena
    // filter relasi Prisma memakai semantik EXISTS.
    if (satkerIds) {
      where.OR = [
        { formasiJabatan: { satkerId: { in: satkerIds } } },
        { pegawai: { unitKerjaId: { in: satkerIds } } },
      ];
    }

    const { rows, total } = await paginate(
      this.prisma,
      (tx) => tx.rencanaPenugasan,
      {
        page,
        limit,
        where,
        orderBy: [{ tahun: "desc" }, { createdAt: "desc" }],
        isolationLevel: "RepeatableRead",
      }
    );

    return { data: rows.map(mapToEntity), total };
  }

  async findPegawaiSummary(id: string) {
    return this.prisma.pegawai.findUnique({
      where: { id },
      select: { id: true, unitKerjaId: true, status: true, deletedAt: true },
    });
  }

  async findFormasiSummary(id: string) {
    return this.prisma.formasiJabatan.findUnique({
      where: { id },
      select: { id: true, satkerId: true, deletedAt: true },
    });
  }

  async create(dto: CreateRencanaPenugasanDTO): Promise<RencanaPenugasan> {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.rencanaPenugasan.create({ data: { ...dto } })
    );
    return mapToEntity(raw);
  }

  async update(
    id: string,
    dto: UpdateRencanaPenugasanDTO
  ): Promise<RencanaPenugasan> {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.rencanaPenugasan.update({
        where: { id },
        data: {
          ...(dto.tanggalEfektif !== undefined && {
            tanggalEfektif: dto.tanggalEfektif,
          }),
          ...(dto.jumlah !== undefined && { jumlah: dto.jumlah }),
          ...(dto.catatan !== undefined && { catatan: dto.catatan }),
        },
      })
    );
    return mapToEntity(raw);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.rencanaPenugasan.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  /**
   * Realisasi: satu transaksi Prisma untuk tutup penugasan lama, buat
   * penugasan baru (kalau ada formasi tujuan), pindah unitKerjaId + outbox
   * (kalau satker berubah), dan tandai rencana. Kalau satu langkah melempar,
   * Prisma me-rollback semuanya — tidak ada penulisan parsial.
   */
  async realisasi(
    input: RealisasiRencanaPenugasanInput
  ): Promise<RealisasiRencanaPenugasanOutput> {
    return withPrismaErrorMapping(() =>
      this.prisma.$transaction(async (tx) => {
        // Trigger ABK mengunci baris pegawai sebelum baris itu diubah di bawah;
        // tanpa lock tabel lebih dulu, urutannya deadlock dengan impor.
        await kunciTulisPegawai(tx);
        // The use case checks before the lock; an import can change the pegawai
        // while this transaction waits.
        const pegawai = await tx.pegawai.findUniqueOrThrow({
          where: { id: input.pegawaiId },
          select: { unitKerjaId: true, status: true, deletedAt: true },
        });
        if (pegawai.deletedAt !== null || pegawai.status !== StatusPegawai.AKTIF) {
          throw new ConflictError(
            "Pegawai sudah dihapus atau tidak aktif lagi. Muat ulang rencana sebelum merealisasikan."
          );
        }
        // Compare-and-swap lebih dulu: UPDATE mengunci baris rencana, jadi
        // transaksi yang kalah menunggu lalu mendapat count === 0 sebelum
        // menyentuh penugasan. Kalau CAS ada di akhir, yang kalah bisa
        // menutup penugasan milik pemenang dengan tglSelesai < tglMulai
        // dan gagal di penugasan_jabatan_tanggal_check, bukan ConflictError.
        const { count } = await tx.rencanaPenugasan.updateMany({
          where: { id: input.id, realisasiPada: null },
          data: { realisasiPada: input.realisasiPada },
        });
        if (count === 0) {
          throw new ConflictError(
            "Rencana ini sudah direalisasikan oleh proses lain."
          );
        }

        const aktif = await tx.penugasanJabatan.findFirst({
          where: { pegawaiId: input.pegawaiId, tglSelesai: null },
        });
        if (aktif) {
          // Hari sebelum tanggalEfektif — penugasan lama dan baru tidak
          // pernah aktif bersamaan pada tanggal yang sama.
          const hariSebelum = new Date(input.tanggalEfektif);
          hariSebelum.setUTCDate(hariSebelum.getUTCDate() - 1);
          await tx.penugasanJabatan.update({
            where: { id: aktif.id },
            data: { tglSelesai: hariSebelum },
          });
        }

        let penugasanBaruId: string | null = null;
        if (input.formasiJabatanId) {
          const baru = await tx.penugasanJabatan.create({
            data: {
              formasiJabatanId: input.formasiJabatanId,
              pegawaiId: input.pegawaiId,
              statusPengisian: StatusPengisian.DEFINITIF,
              tglMulai: input.tanggalEfektif,
              tglSelesai: null,
            },
          });
          penugasanBaruId = baru.id;

          if (input.satkerFormasi && pegawai.unitKerjaId !== input.satkerFormasi) {
            const updated = await tx.pegawai.update({
              where: { id: input.pegawaiId },
              data: { unitKerjaId: input.satkerFormasi },
            });
            await recordPegawaiChange(tx, updated, ChangeAction.UPSERT, "crud-api");
          }
        }

        if (penugasanBaruId) {
          await tx.rencanaPenugasan.update({
            where: { id: input.id },
            data: { realisasiPenugasanId: penugasanBaruId },
          });
        }

        return { penugasanBaruId };
      }, { timeout: BATAS_TRANSAKSI_PEGAWAI_MS })
    );
  }
}
