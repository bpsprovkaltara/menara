import type { JenisSatker } from "@/generated/prisma/enums";

// Hanya dipakai uji seed tim; layanan tiket tidak lagi membaca tim. Dihapus bersama modul tim (#79/#80).
export const KODE_FUNGSI_TIM_SDM = "SDM";
export const KODE_EKSTERNAL_TIM_SDM = "TIM_SDM";
export const KODE_EKSTERNAL_SUBBAGIAN_UMUM = "92810";

/** `petugasLayanan` = baris penetapan satker; `berlaku` sudah memperhitungkan masa, status, dan alamat. */
export interface KonteksGerbang {
  jenisSatker: JenisSatker;
  petugasLayanan: Array<{ pegawaiId: string; berlaku: boolean }>;
}

export interface PetugasLayanan {
  pegawaiId: string;
  kapasitas: "PETUGAS_LAYANAN";
}

export type AlasanAntreanTertutup = "PETUGAS_KOSONG";

export type GerbangTerbuka = { terbuka: true; petugas: PetugasLayanan[] };

export type GerbangAntrean =
  | GerbangTerbuka
  | { terbuka: false; alasan: AlasanAntreanTertutup; petugas: [] };

export function gerbangAntrean(konteks: KonteksGerbang): GerbangAntrean {
  const pegawaiIds = konteks.petugasLayanan
    .filter((p) => p.berlaku)
    .map((p) => p.pegawaiId);
  const petugas = [...new Set(pegawaiIds)].map((pegawaiId) => ({
    pegawaiId,
    kapasitas: "PETUGAS_LAYANAN" as const,
  }));
  return petugas.length > 0
    ? { terbuka: true, petugas }
    : { terbuka: false, alasan: "PETUGAS_KOSONG", petugas: [] };
}

export type JalurTiket = "SATKER" | "PROVINSI";

export interface TiketRingkas {
  pemilikPegawaiId: string;
  jalur: JalurTiket;
  /** Snapshot petugas saat tiket dibuat. Disimpan pada tiket, tidak pernah dikurangi. */
  dikecualikanPegawaiIds: readonly string[];
}

export interface PembacaTiket {
  pegawaiId: string | null;
  /** Peran ADMIN dan pegawainya beralamat di satuan kerja PROVINSI. Akun tanpa pegawai: false. */
  adminProvinsi: boolean;
  superAdmin: boolean;
  /** Pemangku Kepala BPS Provinsi atau Kepala BPS Kabupaten/Kota. */
  kepalaSatker: boolean;
  kepalaBagianUmum: boolean;
}

export function tetapkanJalurTiket(input: {
  pemilikPegawaiId: string;
  kirimKeProvinsi: boolean;
  gerbang: GerbangTerbuka;
}): TiketRingkas {
  const petugasIds = idPetugas(input.gerbang);
  const keProvinsi =
    input.kirimKeProvinsi || petugasIds.includes(input.pemilikPegawaiId);
  return {
    pemilikPegawaiId: input.pemilikPegawaiId,
    jalur: keProvinsi ? "PROVINSI" : "SATKER",
    dikecualikanPegawaiIds: keProvinsi ? petugasIds : [],
  };
}

function idPetugas(gerbang: GerbangAntrean): string[] {
  return gerbang.petugas.map((petugas) => petugas.pegawaiId);
}

/** Kepala, Kabag Umum, dan SUPER_ADMIN tidak membaca tiket orang lain (spec §3). */
export function tertutupBagi(pembaca: PembacaTiket): boolean {
  return pembaca.superAdmin || pembaca.kepalaSatker || pembaca.kepalaBagianUmum;
}

function termasuk(
  pembaca: PembacaTiket,
  pegawaiIds: readonly string[],
): boolean {
  return pembaca.pegawaiId !== null && pegawaiIds.includes(pembaca.pegawaiId);
}

function pembacaJalurProvinsi(
  pembaca: PembacaTiket,
  dikecualikan: readonly string[],
): boolean {
  return pembaca.adminProvinsi && !termasuk(pembaca, dikecualikan);
}

function dikecualikanSekarang(
  tiket: TiketRingkas,
  gerbang: GerbangAntrean,
): string[] {
  return [...tiket.dikecualikanPegawaiIds, ...idPetugas(gerbang)];
}

export function bolehMelihatTiket(
  tiket: TiketRingkas,
  pembaca: PembacaTiket,
  gerbang: GerbangAntrean,
): boolean {
  if (pembaca.pegawaiId === tiket.pemilikPegawaiId) return true;
  if (tertutupBagi(pembaca)) return false;
  if (tiket.jalur === "SATKER") {
    return pembaca.adminProvinsi || termasuk(pembaca, idPetugas(gerbang));
  }
  return pembacaJalurProvinsi(pembaca, dikecualikanSekarang(tiket, gerbang));
}

export function bolehMenjawabTiket(
  tiket: TiketRingkas,
  pembaca: PembacaTiket,
  gerbang: GerbangAntrean,
): boolean {
  if (pembaca.pegawaiId === tiket.pemilikPegawaiId) return false;
  if (tertutupBagi(pembaca)) return false;
  if (tiket.jalur === "SATKER") {
    return termasuk(pembaca, idPetugas(gerbang));
  }
  return pembacaJalurProvinsi(pembaca, dikecualikanSekarang(tiket, gerbang));
}

/** Syarat spec §4: tiket provinsi dari pegawai provinsi harus punya pembaca. */
export function adaPembacaTiketProvinsi(
  kandidat: readonly PembacaTiket[],
  gerbangProvinsi: GerbangAntrean,
): boolean {
  const dikecualikan = idPetugas(gerbangProvinsi);
  return kandidat.some(
    (orang) =>
      !tertutupBagi(orang) && pembacaJalurProvinsi(orang, dikecualikan),
  );
}
