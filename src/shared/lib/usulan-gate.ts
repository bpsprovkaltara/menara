/**
 * Gate validator for UsulanKenaikanPangkat workflow transitions.
 * Pure function — no I/O. Returns the first blocking reason, or null if all gates pass.
 *
 * Rule 18 (blueprint §18): before reaching SIAP_USUL / DIUSULKAN, all of:
 *  1. statusAk = true (AK terpenuhi)
 *  2. hasPenetapanPak = true (ada PAK)
 *  3. golonganAwalId dan golonganTujuanId terset
 *  4. statusDokumen = LENGKAP
 *  5. statusUjiKompetensi ≠ PERLU
 *  6. periodeId terset
 */
export function validateGateSiapUsul(
  usulan: {
    statusAk: boolean;
    golonganAwalId: string | null;
    golonganTujuanId: string | null;
    statusDokumen: string;
    statusUjiKompetensi: string;
    periodeId: string | null;
  },
  hasPenetapanPak: boolean
): string | null {
  if (!usulan.statusAk) return "Angka Kredit belum memenuhi syarat kenaikan pangkat.";
  if (!hasPenetapanPak) return "Belum ada Penetapan PAK (PAK awal) untuk pegawai ini.";
  if (!usulan.golonganAwalId) return "Golongan awal belum ditetapkan.";
  if (!usulan.golonganTujuanId) return "Golongan tujuan belum ditetapkan.";
  if (usulan.statusDokumen !== "LENGKAP") return "Dokumen administrasi belum lengkap.";
  if (usulan.statusUjiKompetensi === "PERLU")
    return "Uji kompetensi diperlukan sebelum usulan dapat diproses.";
  if (!usulan.periodeId) return "Periode kenaikan pangkat belum dipilih.";
  return null;
}
