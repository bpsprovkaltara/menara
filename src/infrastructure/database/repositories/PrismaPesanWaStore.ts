/**
 * Modul: Infrastructure: PrismaPesanWaStore.ts
 * Tanggung jawab: Antrean kirim WhatsApp tiket. Barisnya dibuat `PrismaTiketStore` dalam
 * transaksi tiket; di sini hanya diambil, diperbarui, dan didaftar.
 */
import type { IPesanWaStore, PesanWaDiambil, PesanWaGagal } from "@/core/repositories/IPesanWaStore";
import { cobaLagiSetelah, type HasilPesanWa, type StatusPesanWa } from "@/core/services/pesan-wa";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";

export class PrismaPesanWaStore implements IPesanWaStore {
  constructor(private readonly prisma: PrismaClient) {}

  async ambilBerikutnya(sekarang: Date): Promise<PesanWaDiambil | null> {
    for (;;) {
      const baris = await this.prisma.pesanWaTiket.findFirst({
        where: { status: "MENUNGGU", cobaLagiPada: { lte: sekarang } },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          tiketId: true,
          statusTiket: true,
          percobaan: true,
          createdAt: true,
          tiket: { select: { pemilikPegawaiId: true } },
        },
      });
      if (!baris) return null;
      // CAS pada `percobaan`: dari dua proses yang membaca baris yang sama, satu yang menang.
      const { count } = await this.prisma.pesanWaTiket.updateMany({
        where: { id: baris.id, status: "MENUNGGU", percobaan: baris.percobaan },
        data: { percobaan: { increment: 1 }, cobaLagiPada: cobaLagiSetelah(baris.percobaan, sekarang) },
      });
      if (count === 0) continue;
      const { tiket, percobaan, ...pesan } = baris;
      const lebihBaru = await this.prisma.pesanWaTiket.count({
        where: { tiketId: baris.tiketId, createdAt: { gt: baris.createdAt } },
      });
      return { ...pesan, percobaan: percobaan + 1, pemilikPegawaiId: tiket.pemilikPegawaiId, usang: lebihBaru > 0 };
    }
  }

  async simpanHasilKirim(
    id: string,
    hasil: { status: StatusPesanWa; notifikasiId?: string; alasan: string | null },
  ): Promise<void> {
    await this.prisma.pesanWaTiket.updateMany({ where: { id, status: "MENUNGGU" }, data: hasil });
  }

  async catatCallback(notifikasiId: string, status: HasilPesanWa, alasan: string | null): Promise<boolean> {
    const { count } = await this.prisma.pesanWaTiket.updateMany({
      where: { notifikasiId, status: { in: status === "TERKIRIM" ? ["DITERIMA"] : ["DITERIMA", "TERKIRIM"] } },
      data: { status, alasan },
    });
    return count > 0 || (await this.prisma.pesanWaTiket.count({ where: { notifikasiId } })) > 0;
  }

  async daftarGagal({ tanpaKabarSejak, ...halaman }: { skip: number; take: number; tanpaKabarSejak: Date }): Promise<{ rows: PesanWaGagal[]; total: number }> {
    const where: Prisma.PesanWaTiketWhereInput = {
      OR: [{ status: { in: ["GAGAL", "KEDALUWARSA"] } }, { status: "DITERIMA", updatedAt: { lt: tanpaKabarSejak } }],
    };
    const [rows, total] = await Promise.all([
      this.prisma.pesanWaTiket.findMany({
        where,
        orderBy: { createdAt: "desc" },
        ...halaman,
        select: {
          id: true,
          tiketId: true,
          statusTiket: true,
          status: true,
          alasan: true,
          createdAt: true,
          tiket: { select: { pemilik: { select: { namaLengkap: true } } } },
        },
      }),
      this.prisma.pesanWaTiket.count({ where }),
    ]);
    return { total, rows: rows.map(({ tiket, ...r }) => ({ ...r, pemilikNama: tiket.pemilik.namaLengkap })) };
  }
}
