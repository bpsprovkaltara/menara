import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import type {
  PegawaiSyncDb,
  PegawaiSyncStore,
} from "@/core/use-cases/pegawai/SyncPegawaiFromExcel";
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

  runInSerializableTransaction<T>(
    fn: (db: PegawaiSyncDb & PenyediaanAkunTx) => Promise<T>
  ): Promise<T> {
    // Cast aman: PrismaClient/tx memenuhi PegawaiSyncDb secara struktural
    // (dibuktikan reader() di atas); overload $transaction generik yang
    // menolak inferensinya, bukan strukturnya.
    return this.prisma.$transaction(
      fn as unknown as (tx: Prisma.TransactionClient) => Promise<T>,
      { isolationLevel: "Serializable" }
    );
  }
}
