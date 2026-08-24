/**
 * Overlay rencana penugasan di atas klasifikasi ABK aktual, untuk proyeksi
 * multi-tahun. Lihat ADR 2026-08-03 "Semantik overlay (Stage 3)".
 *
 * PENTING: fungsi ini TIDAK PERNAH membaca `jenis` rencana. Operasi
 * ditentukan murni dari kombinasi `pegawaiId`/`formasiJabatanId` yang hadir
 * (constraint DB: `pegawaiId` null hanya untuk PEGAWAI_BARU, `formasiJabatanId`
 * null hanya untuk KELUAR) — `jenis` cuma label tampilan/filter.
 *
 * Prinsip menyeluruh: data meragukan (pegawai tidak ditemukan, formasi
 * terhapus) selalu diabaikan dan dilaporkan, tidak pernah dihitung — arah
 * kesalahan selalu ke bawah (kepala lebih sedikit).
 */

import type { AbkWorkforceBucket } from "./workforce-snapshot";

export interface RencanaOverlayEmployeeInput {
  pegawaiId: string;
  satkerId: string;
  formasiJabatanId: string | null;
  bucket: AbkWorkforceBucket;
}

export interface RencanaOverlayFormasiInput {
  id: string;
  satkerId: string;
}

export interface RencanaOverlayRencanaInput {
  id: string;
  tahun: number;
  pegawaiId: string | null;
  formasiJabatanId: string | null;
  tanggalEfektif: Date | null;
  jumlah: number;
  createdAt: Date;
}

export type RencanaOverlayIgnoreReason =
  | "pegawai_tidak_ditemukan"
  | "formasi_tidak_ditemukan"
  | "data_tidak_valid";

export interface RencanaOverlayIgnored {
  rencanaId: string;
  alasan: RencanaOverlayIgnoreReason;
}

export type RencanaOverlayOrigin =
  | { tipe: "aktual" }
  | { tipe: "rencana"; rencanaId: string };

export interface RencanaOverlayEmployee {
  /** `null` hanya untuk slot anonim (PEGAWAI_BARU). */
  pegawaiId: string | null;
  satkerId: string;
  formasiJabatanId: string | null;
  bucket: AbkWorkforceBucket;
  /** 1 untuk pegawai riil; jumlah kepala untuk slot anonim. */
  jumlah: number;
  asal: RencanaOverlayOrigin;
}

export interface RencanaOverlayResult {
  employees: RencanaOverlayEmployee[];
  ignored: RencanaOverlayIgnored[];
}

function compareRencana(
  a: RencanaOverlayRencanaInput,
  b: RencanaOverlayRencanaInput
): number {
  const aTime = a.tanggalEfektif?.getTime() ?? Infinity;
  const bTime = b.tanggalEfektif?.getTime() ?? Infinity;
  if (aTime !== bTime) return aTime - bTime;
  return a.createdAt.getTime() - b.createdAt.getTime();
}

function applyOverlayCore(
  classification: {
    employees: RencanaOverlayEmployeeInput[];
    formasi: RencanaOverlayFormasiInput[];
  },
  sortedRelevant: RencanaOverlayRencanaInput[]
): RencanaOverlayResult {
  const employees = new Map<string, RencanaOverlayEmployee>(
    classification.employees.map((employee) => [
      employee.pegawaiId,
      {
        pegawaiId: employee.pegawaiId,
        satkerId: employee.satkerId,
        formasiJabatanId: employee.formasiJabatanId,
        bucket: employee.bucket,
        jumlah: 1,
        asal: { tipe: "aktual" },
      },
    ])
  );
  const formasiById = new Map(
    classification.formasi.map((formasi) => [formasi.id, formasi])
  );
  const anonim: RencanaOverlayEmployee[] = [];
  const ignored: RencanaOverlayIgnored[] = [];

  for (const r of sortedRelevant) {
    const isKeluar = r.pegawaiId !== null && r.formasiJabatanId === null;
    const isPegawaiBaru = r.pegawaiId === null && r.formasiJabatanId !== null;
    const isPindah = r.pegawaiId !== null && r.formasiJabatanId !== null;

    if (isKeluar) {
      if (!employees.has(r.pegawaiId as string)) {
        ignored.push({ rencanaId: r.id, alasan: "pegawai_tidak_ditemukan" });
        continue;
      }
      employees.delete(r.pegawaiId as string);
      continue;
    }

    if (isPegawaiBaru) {
      const formasi = formasiById.get(r.formasiJabatanId as string);
      if (!formasi) {
        ignored.push({ rencanaId: r.id, alasan: "formasi_tidak_ditemukan" });
        continue;
      }
      anonim.push({
        pegawaiId: null,
        satkerId: formasi.satkerId,
        formasiJabatanId: formasi.id,
        bucket: "terpetakan",
        jumlah: r.jumlah,
        asal: { tipe: "rencana", rencanaId: r.id },
      });
      continue;
    }

    if (isPindah) {
      const existing = employees.get(r.pegawaiId as string);
      if (!existing) {
        ignored.push({ rencanaId: r.id, alasan: "pegawai_tidak_ditemukan" });
        continue;
      }
      const formasi = formasiById.get(r.formasiJabatanId as string);
      if (!formasi) {
        ignored.push({ rencanaId: r.id, alasan: "formasi_tidak_ditemukan" });
        continue;
      }
      employees.set(r.pegawaiId as string, {
        ...existing,
        satkerId: formasi.satkerId,
        formasiJabatanId: formasi.id,
        bucket: "terpetakan",
        asal: { tipe: "rencana", rencanaId: r.id },
      });
      continue;
    }

    // pegawaiId dan formasiJabatanId sama-sama null: baris tidak valid,
    // tidak boleh terjadi lolos CHECK constraint, tapi tetap fail-closed.
    ignored.push({ rencanaId: r.id, alasan: "data_tidak_valid" });
  }

  return {
    employees: [...employees.values(), ...anonim],
    ignored,
  };
}

export function applyRencanaOverlay(
  classification: {
    employees: RencanaOverlayEmployeeInput[];
    formasi: RencanaOverlayFormasiInput[];
  },
  rencana: RencanaOverlayRencanaInput[],
  tahunTarget: number,
  tahunBerjalan: number
): RencanaOverlayResult {
  // Rencana tahun lewat (< tahunBerjalan) atau melewati tahun target bukan
  // anomali — cukup belum relevan untuk proyeksi ini, tidak dilaporkan.
  const relevant = rencana
    .filter((r) => r.tahun >= tahunBerjalan && r.tahun <= tahunTarget)
    .slice()
    .sort(compareRencana);
  return applyOverlayCore(classification, relevant);
}

export interface RencanaOverlayPeriodeRencanaInput extends RencanaOverlayRencanaInput {
  /**
   * Ordinal periode caller-computed (mis. `tahun*2 + (semester-1)`, lihat
   * `PeriodePerencanaan.urutan`) — bukan raw id, supaya urutan deterministik
   * tanpa join tambahan di dalam fungsi murni ini.
   */
  periodeUrutan: number;
}

function comparePeriode(
  a: RencanaOverlayPeriodeRencanaInput,
  b: RencanaOverlayPeriodeRencanaInput
): number {
  if (a.periodeUrutan !== b.periodeUrutan) return a.periodeUrutan - b.periodeUrutan;
  return compareRencana(a, b);
}

/**
 * Sama seperti `applyRencanaOverlay`, tapi diurutkan per periode (semester)
 * alih-alih per tahun mentah — dipakai `ProyeksiPerencanaan` untuk tie-break
 * yang lebih presisi saat dua rencana ada di tahun yang sama tapi semester
 * berbeda. Caller bertanggung jawab menyaring baris yang relevan (mis. hanya
 * yang `periodeUrutan < targetPeriodeUrutan`) sebelum memanggil ini kalau
 * ingin baseline "posisi di awal periode N"; fungsi ini sendiri tidak
 * menyaring cakupan, hanya urutan.
 */
export function applyRencanaOverlayByPeriode(
  classification: {
    employees: RencanaOverlayEmployeeInput[];
    formasi: RencanaOverlayFormasiInput[];
  },
  rencana: RencanaOverlayPeriodeRencanaInput[]
): RencanaOverlayResult {
  const sorted = rencana.slice().sort(comparePeriode);
  return applyOverlayCore(classification, sorted);
}
