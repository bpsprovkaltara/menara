/**
 * Modul: Infrastructure: PrismaGerbangLayananQuery.ts
 * Tanggung jawab: Memuat konteks gerbang layanan satu satuan kerja.
 * Jabatan Kepala Subbagian Umum diambil dari `jabatanKetuaId` tim organik
 * Subbagian Umum (ADR 0014), bukan dari string nama.
 */

import type { IGerbangLayananQuery } from "@/core/repositories/IGerbangLayananQuery";
import {
  KODE_EKSTERNAL_SUBBAGIAN_UMUM,
  KODE_EKSTERNAL_TIM_SDM,
  KODE_FUNGSI_TIM_SDM,
  type KonteksGerbang,
} from "@/core/services/gerbang-layanan";
import { effectiveOnDate } from "@/core/use-cases/abk/workforce-snapshot";
import type { PrismaClient } from "@/generated/prisma/client";
import type { JenisSatker, StatusPegawai } from "@/generated/prisma/enums";

type Periode = { tglMulai: Date | null; tglSelesai: Date | null };

export interface BarisKonteksGerbang {
  jenisSatker: JenisSatker;
  jabatanKepalaSubbagianId: string | null;
  pemangku: Array<{ id: string; status: StatusPegawai }>;
  keanggotaanTimSdm: Array<{
    pegawaiId: string;
    tglMulai: Date;
    tglSelesai: Date | null;
    tim: Periode;
    pegawai: { status: StatusPegawai; unitKerjaId: string };
  }>;
}

export function petakanKonteksGerbang(
  baris: BarisKonteksGerbang,
  satkerId: string,
  pada: Date,
): KonteksGerbang {
  return {
    jenisSatker: baris.jenisSatker,
    jabatanKepalaSubbagianTerdata: baris.jabatanKepalaSubbagianId !== null,
    pemangkuSubbagian: baris.pemangku.map((p) => ({
      pegawaiId: p.id,
      aktif: p.status === "AKTIF",
    })),
    anggotaTimSdm: baris.keanggotaanTimSdm.map((k) => ({
      pegawaiId: k.pegawaiId,
      berlaku:
        effectiveOnDate(k, pada) &&
        effectiveOnDate(k.tim, pada) &&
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
    const provinsi = satker.jenisSatker === "PROVINSI";

    const subbagian = provinsi
      ? null
      : await this.prisma.timKerja.findFirst({
          where: {
            kodeEksternal: KODE_EKSTERNAL_SUBBAGIAN_UMUM,
            deletedAt: null,
          },
          select: { jabatanKetuaId: true },
        });
    const jabatanKepalaSubbagianId = subbagian?.jabatanKetuaId ?? null;

    const [pemangku, keanggotaanTimSdm] = await Promise.all([
      jabatanKepalaSubbagianId
        ? this.prisma.pegawai.findMany({
            where: {
              unitKerjaId: satkerId,
              jabatanId: jabatanKepalaSubbagianId,
              deletedAt: null,
            },
            select: { id: true, status: true },
          })
        : [],
      provinsi
        ? this.prisma.keanggotaanTim.findMany({
            where: {
              unitKerjaId: satkerId,
              pegawai: { deletedAt: null },
              tim: {
                kodeEksternal: KODE_EKSTERNAL_TIM_SDM,
                deletedAt: null,
                fungsi: {
                  is: { kode: KODE_FUNGSI_TIM_SDM, deletedAt: null },
                },
              },
            },
            select: {
              pegawaiId: true,
              tglMulai: true,
              tglSelesai: true,
              tim: { select: { tglMulai: true, tglSelesai: true } },
              pegawai: { select: { status: true, unitKerjaId: true } },
            },
          })
        : [],
    ]);

    return petakanKonteksGerbang(
      {
        jenisSatker: satker.jenisSatker,
        jabatanKepalaSubbagianId,
        pemangku,
        keanggotaanTimSdm,
      },
      satkerId,
      new Date(),
    );
  }
}
