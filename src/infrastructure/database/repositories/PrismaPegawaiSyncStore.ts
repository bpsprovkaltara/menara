import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import type {
  PegawaiSyncDb,
  PegawaiSyncStore,
} from "@/core/use-cases/pegawai/SyncPegawaiFromExcel";
import { ConflictError } from "@/core/errors/domain-error";
import { adalahKonflikTransaksi } from "@/infrastructure/database/prisma/map-prisma-error";
import { BATAS_TRANSAKSI_PEGAWAI_MS, kunciTulisPegawai } from "@/core/services/pegawai-change-log";
import type { PenyediaanAkunTx } from "@/core/use-cases/pegawai/SediakanAkunPegawai";

/**
 * Implementasi Prisma dari port PegawaiSyncStore. Transaksi serializable
 * dijamin tetap satu kesatuan (baca rencana ulang + tulis + outbox + audit)
 * sesuai kontrak transactional outbox.
 */
export class PrismaPegawaiSyncStore implements PegawaiSyncStore {
  constructor(private readonly prisma: PrismaClient) {}

  reader(): PegawaiSyncDb {
    return this.prisma;
  }

  async runInSerializableTransaction<T>(
    fn: (db: PegawaiSyncDb & PenyediaanAkunTx) => Promise<T>
  ): Promise<T> {
    // Cast aman: PrismaClient/tx memenuhi PegawaiSyncDb secara struktural
    // (dibuktikan reader() di atas); overload $transaction generik yang
    // menolak inferensinya, bukan strukturnya.
    const jalankan = fn as unknown as (tx: Prisma.TransactionClient) => Promise<T>;
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          await kunciTulisPegawai(tx);
          return jalankan(tx);
        },
        { isolationLevel: "Serializable", timeout: BATAS_TRANSAKSI_PEGAWAI_MS }
      );
    } catch (error) {
      if (adalahKonflikTransaksi(error)) {
        throw new ConflictError(
          "Data berubah bersamaan. Buat preview baru sebelum menerapkan sinkronisasi."
        );
      }
      throw error;
    }
  }
}
