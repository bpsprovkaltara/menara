/** Menanam keanggotaan tim sintetis di DB E2E untuk matriks peran panel riwayat tim. */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { CATATAN_DUA, CATATAN_SATU, PEGAWAI_UJI } from "./data-riwayat-tim";

export async function tanamRiwayatTim(databaseUrl: string): Promise<void> {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  const dasar = {
    isKetua: false, tanggalMulai: new Date("2026-01-15T00:00:00Z"), status: "SESUAI", sumber: "KIPAPP",
    timId: "e2e-tim", putaranSinkron: "e2e", periodeNama: "Periode Sintetis", periodeTahun: 2026,
    periodeMulai: new Date("2026-01-01"), periodeSelesai: new Date("2026-12-31"),
  };
  try {
    await prisma.kinaraTimKeanggotaan.createMany({ data: [
      { ...dasar, id: "e2e-m1", pegawaiId: PEGAWAI_UJI.statistisiMuda, nip: "e2e-nip-1", timNama: "Tim Sintetis Satu", unitKerjaNama: "Satker Fiktif", catatan: CATATAN_SATU, isKetua: true },
      { ...dasar, id: "e2e-m2", pegawaiId: PEGAWAI_UJI.statistisiMuda, nip: "e2e-nip-1", timNama: "Tim Dihapus Sumber", unitKerjaNama: "Satker Fiktif", dihapusDiSumber: new Date("2026-05-05T00:00:00Z") },
      { ...dasar, id: "e2e-m3", pegawaiId: PEGAWAI_UJI.pranataKomputer, nip: "e2e-nip-2", timNama: "Tim Sintetis Dua", unitKerjaNama: "Satker Fiktif", sumber: "MANUAL", catatan: CATATAN_DUA },
    ] });
    await prisma.kinaraTimSyncState.createMany({
      data: [{ id: "tim-keanggotaan", status: "SUCCESS", lastSuccessAt: new Date("2026-11-01T02:00:00Z") }],
      skipDuplicates: true,
    });
  } finally {
    await prisma.$disconnect();
  }
}

// CI menguji image tanpa webServer Playwright, jadi siapkan-db tidak jalan: tanam lewat CLI.
if (import.meta.main) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL wajib untuk menanam riwayat tim");
  await tanamRiwayatTim(url);
}
