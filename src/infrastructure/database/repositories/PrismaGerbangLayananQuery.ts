/**
 * Modul: Infrastructure: PrismaGerbangLayananQuery.ts
 * Tanggung jawab: Memuat konteks gerbang layanan satu satuan kerja dari tabel
 * `petugas_layanan` (ADR 0018). Aturan yang sama untuk provinsi dan kabupaten/kota.
 */

import type { IGerbangLayananQuery } from "@/core/repositories/IGerbangLayananQuery";
import type { KonteksGerbang } from "@/core/services/gerbang-layanan";
import type { PrismaClient } from "@/generated/prisma/client";
import type { JenisSatker, StatusPegawai } from "@/generated/prisma/enums";

export interface BarisKonteksGerbang {
  jenisSatker: JenisSatker;
  petugas: Array<{
    pegawaiId: string;
    tanggalMulai: Date;
    /** Eksklusif: petugas kehilangan peran pada tanggal ini. */
    tanggalSelesai: Date | null;
    pegawai: { status: StatusPegawai; unitKerjaId: string };
  }>;
}

// Kolom @db.Date tersimpan 00:00 UTC; bandingkan sebagai YYYY-MM-DD.
const ymd = (d: Date) => d.toISOString().slice(0, 10);
// Hari ini menurut kalender WITA (server bisa berjalan di UTC); sama dengan halaman petugas-layanan.
const hariWita = (d: Date) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Makassar" }).format(d);

export function petakanKonteksGerbang(
  baris: BarisKonteksGerbang,
  satkerId: string,
  pada: Date,
): KonteksGerbang {
  const hariIni = hariWita(pada);
  return {
    jenisSatker: baris.jenisSatker,
    petugasLayanan: baris.petugas.map((k) => ({
      pegawaiId: k.pegawaiId,
      berlaku:
        ymd(k.tanggalMulai) <= hariIni &&
        (k.tanggalSelesai === null || ymd(k.tanggalSelesai) > hariIni) &&
        k.pegawai.status === "AKTIF" &&
        k.pegawai.unitKerjaId === satkerId,
    })),
  };
}

export class PrismaGerbangLayananQuery implements IGerbangLayananQuery {
  constructor(private readonly prisma: PrismaClient) {}

  async muatKonteks(satkerId: string): Promise<KonteksGerbang | null> {
    const satker = await this.prisma.unitKerja.findFirst({
      where: { id: satkerId, deletedAt: null, jenisSatker: { not: null } },
      select: { jenisSatker: true },
    });
    if (!satker?.jenisSatker) return null;
    const petugas = await this.prisma.petugasLayanan.findMany({
      where: { satkerId, pegawai: { deletedAt: null } },
      select: {
        pegawaiId: true,
        tanggalMulai: true,
        tanggalSelesai: true,
        pegawai: { select: { status: true, unitKerjaId: true } },
      },
    });

    return petakanKonteksGerbang(
      { jenisSatker: satker.jenisSatker, petugas },
      satkerId,
      new Date(),
    );
  }
}
