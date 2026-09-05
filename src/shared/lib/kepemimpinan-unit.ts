import type { PrismaClient } from "@/generated/prisma/client";
import { effectiveOnDate } from "@/core/use-cases/abk/workforce-snapshot";

export interface KepemimpinanUnit {
  /** Nama kepala satker tercatat; `null` bila belum ditetapkan. */
  namaKepala: string | null;
  /** Nama jabatan kepala satker turunan dari katalog; `null` bila satker belum punya kursi "Kepala BPS ...". */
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
};

/**
 * Ringkasan kepemimpinan untuk sekumpulan unit dalam sedikit query, dipakai
 * bersama oleh daftar dan halaman detail unit kerja agar keduanya tidak
 * menghitung "siapa kepala, dan apakah masih cocok" dengan cara berbeda.
 *
 * Kursi kepala tiap satker diturunkan: formasi di satker itu yang jabatannya
 * berflag `kepalaSatker` di katalog. Tidak ada penanda tersimpan.
 */
// Prisma client di-import dinamis di dalam fungsi (bukan di level modul)
// supaya test bisa menyuntikkan fake tanpa memuat client sungguhan —
// pola yang sama dengan `authz.ts`.
export async function ringkasKepemimpinanUnit(
  units: UnitRingkas[],
  pada: Date = new Date(),
  dbOverride?: PrismaClient
): Promise<Map<string, KepemimpinanUnit>> {
  const db =
    dbOverride ??
    (await import("@/infrastructure/database/prisma/client")).prisma;
  const unitIds = units.map((unit) => unit.id);
  const kepalaIds = units
    .map((unit) => unit.kepalaId)
    .filter((id): id is string => id !== null);

  const kepalaFormasiRows = unitIds.length
    ? await db.formasiJabatan.findMany({
        where: {
          satkerId: { in: unitIds },
          deletedAt: null,
          jabatan: { kepalaSatker: true },
        },
        orderBy: { id: "asc" },
        select: {
          id: true,
          satkerId: true,
          jabatan: { select: { nama: true } },
        },
      })
    : [];

  // Satu kursi kepala per satker; kalau ada lebih (data tidak konsisten) ambil
  // yang pertama secara deterministik.
  const kepalaFormasiBySatker = new Map<string, { id: string; nama: string }>();
  for (const row of kepalaFormasiRows) {
    if (!kepalaFormasiBySatker.has(row.satkerId)) {
      kepalaFormasiBySatker.set(row.satkerId, {
        id: row.id,
        nama: row.jabatan.nama,
      });
    }
  }
  const slotIds = [...kepalaFormasiBySatker.values()].map((v) => v.id);

  const [kepalaRows, penugasanRows] = await Promise.all([
    kepalaIds.length
      ? db.pegawai.findMany({
          where: { id: { in: kepalaIds } },
          select: { id: true, namaLengkap: true },
        })
      : Promise.resolve([]),
    slotIds.length
      ? db.penugasanJabatan.findMany({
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

  const pengisiBySlot = new Map<
    string,
    Array<{ id: string; namaLengkap: string }>
  >();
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
    const kepalaFormasi = kepalaFormasiBySatker.get(unit.id) ?? null;
    const pengisiSlot = kepalaFormasi
      ? (pengisiBySlot.get(kepalaFormasi.id) ?? [])
      : [];
    hasil.set(unit.id, {
      namaKepala: unit.kepalaId
        ? (namaKepalaById.get(unit.kepalaId) ?? null)
        : null,
      namaSlot: kepalaFormasi?.nama ?? null,
      pengisiSlot,
      // Tanpa kursi kepala di satker tidak ada pembanding — bukan drift, itu
      // keadaan "data formasi belum lengkap".
      drift:
        unit.kepalaId !== null &&
        kepalaFormasi !== null &&
        !pengisiSlot.some((p) => p.id === unit.kepalaId),
    });
  }
  return hasil;
}
