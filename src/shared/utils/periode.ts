/**
 * Urutan monoton untuk perbandingan periode lintas tahun+semester,
 * konsisten dengan `PeriodePerencanaan.urutan` (entitas).
 */
export function urutanPeriode(tahun: number, semester: number): number {
  return tahun * 2 + (semester - 1);
}

/**
 * Label singkat tab periode, mis. "2026 · S1". Tabular-nums via kelas CSS
 * (mono/tabular) di komponen; di sini hanya teks.
 */
export function labelPeriodeTab(tahun: number, semester: number): string {
  return `${tahun} · S${semester}`;
}

export interface PeriodeTabItem {
  id: string;
  tahun: number;
  semester: number;
  finalisasiPada: Date | null;
}

/**
 * Urutan tab periode untuk switcher: **aktif dulu** (titik masuk utama),
 * lalu berikutnya, lalu riwayat final dari yang termuda. Aktif vs berikutnya
 * ditentukan lewat `periodeAktifId` — bukan dari tanggal, agar halaman detail
 * periode berikutnya pun menampilkan urutan yang sama (aktif tetap memimpin).
 * Periode final non-aktif diurutkan `urutan` desc (termuda dulu).
 */
export function urutkanPeriodeTabs(
  periodes: PeriodeTabItem[],
  periodeAktifId: string
): PeriodeTabItem[] {
  return periodes.slice().sort((a, b) => {
    const aAktif = a.id === periodeAktifId;
    const bAktif = b.id === periodeAktifId;
    if (aAktif && !bAktif) return -1;
    if (!aAktif && bAktif) return 1;
    // Sisa diurutkan termuda (urutan desc) — aktif yang unik tak terpengaruh.
    return urutanPeriode(b.tahun, b.semester) - urutanPeriode(a.tahun, a.semester);
  });
}
