import type { PrismaClient } from "@/generated/prisma/client";
import { effectiveOnDate } from "@/core/use-cases/abk/workforce-snapshot";

export interface KepemimpinanUnit {
  /** Nama kepala satker tercatat; `null` bila belum ditetapkan. */
  namaKepala: string | null;
  /** Nama jabatan yang ditandai sebagai slot kepala; `null` bila belum ditandai. */
  namaSlot: string | null;
  /** Pengisi slot kepala saat ini — bisa lebih dari satu (mis. definitif + Plt). */
  pengisiSlot: Array<{ id: string; namaLengkap: string }>;
  /**
   * Kepala tercatat bukan (lagi) pengisi slot kepala. Berkonsekuensi akses:
   * orang yang sudah tidak menjabat masih memegang scope data satker ini.
   * Sengaja tidak diperbaiki otomatis — memperbaikinya diam-diam sama saja
   * dengan menurunkan `kepalaId` dari data penugasan, dan penugasan bisa
   * ditulis oleh import ABK.
   */
  drift: boolean;
}

type UnitRingkas = {
  id: string;
  kepalaId: string | null;
  formasiKepalaId: string | null;
};

/**
 * Ringkasan kepemimpinan untuk sekumpulan unit dalam sedikit query, dipakai
 * bersama oleh daftar dan halaman detail unit kerja agar keduanya tidak
 * menghitung "siapa kepala, dan apakah masih cocok" dengan cara berbeda.
 */
export async function ringkasKepemimpinanUnit(
  prisma: PrismaClient,
  units: UnitRingkas[],
  pada: Date = new Date()
): Promise<Map<string, KepemimpinanUnit>> {
  const kepalaIds = units
    .map((unit) => unit.kepalaId)
    .filter((id): id is string => id !== null);
  const slotIds = units
    .map((unit) => unit.formasiKepalaId)
    .filter((id): id is string => id !== null);

  const [kepalaRows, slotRows, penugasanRows] = await Promise.all([
    kepalaIds.length
      ? prisma.pegawai.findMany({
          where: { id: { in: kepalaIds } },
          select: { id: true, namaLengkap: true },
        })
      : Promise.resolve([]),
    slotIds.length
      ? prisma.formasiJabatan.findMany({
          where: { id: { in: slotIds } },
          select: { id: true, jabatan: { select: { nama: true } } },
        })
      : Promise.resolve([]),
    slotIds.length
      ? prisma.penugasanJabatan.findMany({
          where: { formasiJabatanId: { in: slotIds } },
          select: {
            formasiJabatanId: true,
            tglMulai: true,
            tglSelesai: true,
            pegawai: { select: { id: true, namaLengkap: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  const namaKepalaById = new Map(
    kepalaRows.map((row) => [row.id, row.namaLengkap])
  );
  const namaSlotById = new Map(
    slotRows.map((row) => [row.id, row.jabatan.nama])
  );

  const pengisiBySlot = new Map<string, Array<{ id: string; namaLengkap: string }>>();
  for (const row of penugasanRows) {
    if (!effectiveOnDate(row, pada)) continue;
    const list = pengisiBySlot.get(row.formasiJabatanId) ?? [];
    if (!list.some((p) => p.id === row.pegawai.id)) {
      list.push({ id: row.pegawai.id, namaLengkap: row.pegawai.namaLengkap });
    }
    pengisiBySlot.set(row.formasiJabatanId, list);
  }

  const hasil = new Map<string, KepemimpinanUnit>();
  for (const unit of units) {
    const pengisiSlot = unit.formasiKepalaId
      ? (pengisiBySlot.get(unit.formasiKepalaId) ?? [])
      : [];
    hasil.set(unit.id, {
      namaKepala: unit.kepalaId
        ? (namaKepalaById.get(unit.kepalaId) ?? null)
        : null,
      namaSlot: unit.formasiKepalaId
        ? (namaSlotById.get(unit.formasiKepalaId) ?? null)
        : null,
      pengisiSlot,
      // Tanpa slot yang ditandai tidak ada pembanding, jadi bukan drift —
      // itu keadaan "belum disiapkan", bukan "tidak sinkron".
      drift:
        unit.kepalaId !== null &&
        unit.formasiKepalaId !== null &&
        !pengisiSlot.some((p) => p.id === unit.kepalaId),
    });
  }
  return hasil;
}
