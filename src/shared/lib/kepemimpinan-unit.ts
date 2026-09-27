import type { PrismaClient } from "@/generated/prisma/client";
import { StatusPegawai } from "@/generated/prisma/enums";
import {
  nilaiKelayakanKepala,
  type AlasanKepalaTidakLayak,
} from "@/core/services/kelayakan-kepala";

export interface KepemimpinanUnit {
  /** Nama kepala tercatat; `null` bila belum ditetapkan. */
  namaKepala: string | null;
  /** Nama jabatan kepala unit dari katalog; `null` bila belum ditentukan. */
  namaJabatanKepala: string | null;
  /** Pegawai aktif yang terdaftar di unit dan berjabatan kepala unit — pilihan penetapan. */
  calonKepala: Array<{ id: string; namaLengkap: string }>;
  /**
   * Kepala tercatat yang tidak lagi memenuhi syarat penetapan. Akses tidak
   * dicabut otomatis (keputusan fondasi no. 10) — hanya diperingatkan.
   */
  alasanDrift: AlasanKepalaTidakLayak[];
}

type UnitRingkas = { id: string; kepalaId: string | null; jabatanKepalaId: string | null };

// Prisma client di-import dinamis supaya test bisa menyuntikkan fake.
export async function ringkasKepemimpinanUnit(
  units: UnitRingkas[],
  dbOverride?: PrismaClient
): Promise<Map<string, KepemimpinanUnit>> {
  const db = dbOverride ?? (await import("@/infrastructure/database/prisma/client")).prisma;
  const kepalaIds = units.map((u) => u.kepalaId).filter((id): id is string => id !== null);
  const jabatanIds = units.map((u) => u.jabatanKepalaId).filter((id): id is string => id !== null);

  const [kepalaRows, jabatanRows, calonRows] = await Promise.all([
    kepalaIds.length
      ? db.pegawai.findMany({
          where: { id: { in: kepalaIds } },
          select: { id: true, namaLengkap: true, status: true, unitKerjaId: true, jabatanId: true },
        })
      : Promise.resolve([]),
    jabatanIds.length
      ? db.jabatan.findMany({ where: { id: { in: jabatanIds } }, select: { id: true, nama: true } })
      : Promise.resolve([]),
    jabatanIds.length
      ? db.pegawai.findMany({
          where: {
            deletedAt: null,
            status: StatusPegawai.AKTIF,
            jabatanId: { in: jabatanIds },
            unitKerjaId: { in: units.map((u) => u.id) },
          },
          select: { id: true, namaLengkap: true, unitKerjaId: true, jabatanId: true },
          orderBy: { namaLengkap: "asc" },
        })
      : Promise.resolve([]),
  ]);

  const kepalaById = new Map(kepalaRows.map((r) => [r.id, r]));
  const namaJabatanById = new Map(jabatanRows.map((r) => [r.id, r.nama]));

  const hasil = new Map<string, KepemimpinanUnit>();
  for (const unit of units) {
    const kepala = unit.kepalaId ? kepalaById.get(unit.kepalaId) ?? null : null;
    hasil.set(unit.id, {
      namaKepala: kepala?.namaLengkap ?? null,
      namaJabatanKepala: unit.jabatanKepalaId ? namaJabatanById.get(unit.jabatanKepalaId) ?? null : null,
      calonKepala: calonRows
        .filter((r) => r.unitKerjaId === unit.id && r.jabatanId === unit.jabatanKepalaId)
        .map((r) => ({ id: r.id, namaLengkap: r.namaLengkap })),
      alasanDrift: kepala ? nilaiKelayakanKepala(unit, kepala) : [],
    });
  }
  return hasil;
}
