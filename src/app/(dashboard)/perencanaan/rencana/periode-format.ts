/**
 * Helper format untuk konteks periode perencanaan di halaman detail.
 * Dulang bagian dari list page yang dihapus; dipindah ke sini karena detail
 * kini menampilkan konteks periode (rentang tanggal) di description-nya.
 */

export function fmtTanggal(d: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(d);
}

export function fmtRentangPeriode(mulai: Date, selesai: Date): string {
  return `${fmtTanggal(mulai)} – ${fmtTanggal(selesai)}`;
}
