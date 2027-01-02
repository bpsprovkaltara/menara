import type { PrismaClient } from "@/generated/prisma/client";
import type { IRiwayatTimQuery, RiwayatTimBaris } from "@/core/repositories/IRiwayatTimQuery";

export class PrismaRiwayatTimQuery implements IRiwayatTimQuery {
  constructor(private readonly prisma: PrismaClient) {}

  async daftar(pegawaiId: string): Promise<RiwayatTimBaris[]> {
    const rows = await this.prisma.kinaraTimKeanggotaan.findMany({
      where: { pegawaiId, dihapusDiSumber: null },
      orderBy: [{ tanggalMulai: "desc" }, { tanggalSelesai: { sort: "desc", nulls: "first" } }, { id: "asc" }],
      select: {
        id: true, timNama: true, isKetua: true, tanggalMulai: true, tanggalSelesai: true,
        status: true, sumber: true, catatan: true, unitKerjaNama: true, periodeNama: true, periodeTahun: true,
        periodeMulai: true, periodeSelesai: true,
        unitKerja: { select: { name: true } },
      },
    });
    return rows.map((r) => ({
      id: r.id,
      timNama: r.timNama,
      satker: r.unitKerja?.name ?? r.unitKerjaNama,
      periode: r.periodeNama && r.periodeTahun && !r.periodeNama.includes(String(r.periodeTahun))
        ? `${r.periodeNama} ${r.periodeTahun}`
        : (r.periodeNama ?? (r.periodeTahun ? String(r.periodeTahun) : null)),
      periodeMulai: r.periodeMulai,
      periodeSelesai: r.periodeSelesai,
      isKetua: r.isKetua,
      tanggalMulai: r.tanggalMulai,
      tanggalSelesai: r.tanggalSelesai,
      status: r.status,
      sumber: r.sumber,
      catatan: r.catatan,
    }));
  }

  async sinkronTerakhir(): Promise<Date | null> {
    // Tabel keadaan hanya punya satu baris.
    const state = await this.prisma.kinaraTimSyncState.findFirst({
      select: { lastSuccessAt: true },
    });
    return state?.lastSuccessAt ?? null;
  }
}
