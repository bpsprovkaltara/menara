/**
 * Modul: PrismaPenugasanJabatanStore
 * Tanggung jawab: Implementasi port IPenugasanJabatanStore — unit-of-work
 * transaksi Serializable untuk penempatan massal.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import type {
  IPenempatanMassalTx,
  IPenugasanJabatanStore,
} from "@/core/repositories/IPenugasanJabatanStore";

export class PrismaPenugasanJabatanStore implements IPenugasanJabatanStore {
  constructor(private readonly prisma: PrismaClient) {}

  withSerializableTx<T>(
    fn: (tx: IPenempatanMassalTx) => Promise<T>
  ): Promise<T> {
    return this.prisma.$transaction(
      async (tx): Promise<T> => {
        const adapter: IPenempatanMassalTx = {
          async findPegawaiUntukPenempatan(pegawaiIds) {
            const rows = await tx.pegawai.findMany({
              where: { id: { in: pegawaiIds }, deletedAt: null },
              select: {
                id: true,
                namaLengkap: true,
                unitKerjaId: true,
                status: true,
                penugasanJabatan: {
                  where: { tglSelesai: null },
                  select: { id: true },
                },
              },
            });
            return rows.map((row) => ({
              id: row.id,
              namaLengkap: row.namaLengkap,
              unitKerjaId: row.unitKerjaId,
              status: row.status,
              penugasanAktifIds: row.penugasanJabatan.map((item) => item.id),
            }));
          },
          async findFormasiUntukPenempatan(formasiIds) {
            const rows = await tx.formasiJabatan.findMany({
              where: { id: { in: formasiIds }, deletedAt: null },
              select: {
                id: true,
                satkerId: true,
                jabatan: { select: { nama: true } },
              },
            });
            return rows.map((row) => ({
              id: row.id,
              satkerId: row.satkerId,
              jabatanNama: row.jabatan.nama,
            }));
          },
          async createPenugasan(data) {
            await tx.penugasanJabatan.create({
              data: {
                pegawaiId: data.pegawaiId,
                formasiJabatanId: data.formasiJabatanId,
                statusPengisian: data.statusPengisian,
                tglMulai: data.tglMulai,
                tglSelesai: null,
              },
            });
          },
        };
        return fn(adapter);
      },
      { isolationLevel: "Serializable" }
    );
  }
}
