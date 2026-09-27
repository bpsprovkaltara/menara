import { StatusPegawai } from "@/generated/prisma/enums";

/**
 * Satu-satunya aturan "siapa yang layak menjadi kepala unit". Dipakai use case
 * penetapan (menolak) dan pembaca drift (memperingatkan), supaya syarat
 * penetapan dan syarat drift tidak dapat berbeda.
 *
 * Dasar: Peraturan BPS 5/2023 Pasal 25 — keempat jabatan kepala diangkat
 * dengan SK Kepala BPS, sehingga jabatan resmi adalah pegangannya. Syarat
 * jabatan definitif (bukan penugasan/Plt) menyusul di Fondasi Bagian 3.
 */
export type AlasanKepalaTidakLayak =
  | "JABATAN_KEPALA_BELUM_DITENTUKAN"
  | "TIDAK_AKTIF"
  | "UNIT_BERBEDA"
  | "JABATAN_BERBEDA";

export const LABEL_ALASAN_KEPALA: Record<AlasanKepalaTidakLayak, string> = {
  JABATAN_KEPALA_BELUM_DITENTUKAN: "jabatan kepala unit ini belum ditentukan",
  TIDAK_AKTIF: "sudah tidak berstatus aktif",
  UNIT_BERBEDA: "tercatat di unit lain",
  JABATAN_BERBEDA: "jabatan resminya bukan jabatan kepala unit ini",
};

export function nilaiKelayakanKepala(
  unit: { id: string; jabatanKepalaId: string | null },
  pegawai: { status: StatusPegawai; unitKerjaId: string; jabatanId: string | null }
): AlasanKepalaTidakLayak[] {
  if (unit.jabatanKepalaId === null) return ["JABATAN_KEPALA_BELUM_DITENTUKAN"];
  const alasan: AlasanKepalaTidakLayak[] = [];
  if (pegawai.status !== StatusPegawai.AKTIF) alasan.push("TIDAK_AKTIF");
  if (pegawai.unitKerjaId !== unit.id) alasan.push("UNIT_BERBEDA");
  if (pegawai.jabatanId !== unit.jabatanKepalaId) alasan.push("JABATAN_BERBEDA");
  return alasan;
}
