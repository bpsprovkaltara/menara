import type {
  GerbangAntrean,
  JalurTiket,
  PembacaTiket,
} from "./gerbang-layanan";

/** Pembaca beserta satker tempat ia menjadi petugas gerbang (spec §7.2). */
export interface PembacaTiketBerkapasitas extends PembacaTiket {
  petugasDiSatkerId: string | null;
}

/** Rumus yang sama dipakai SQL daftar (`petakanWhereAkses`) dan penyaring in-memory. */
export interface KriteriaAksesTiket {
  pegawaiId: string;
  tertutup: boolean;
  adminProvinsi: boolean;
  petugasDiSatkerId: string | null;
}

export interface TiketUntukKriteria {
  pemilikPegawaiId: string;
  jalur: JalurTiket;
  satkerId: string;
  dikecualikanPegawaiIds: readonly string[];
}

/**
 * Seorang pegawai hanya petugas di satkernya sendiri; `gerbang` adalah gerbang
 * satker pegawai itu. Gerbang tertutup atau bukan anggota: null.
 */
export function petugasDiSatker(
  pembaca: { pegawaiId: string | null; satkerId: string | null },
  gerbang: GerbangAntrean,
): string | null {
  if (pembaca.pegawaiId === null || pembaca.satkerId === null) return null;
  const id = pembaca.pegawaiId;
  return gerbang.petugas.some((p) => p.pegawaiId === id)
    ? pembaca.satkerId
    : null;
}

export function kriteriaAksesTiket(
  pembaca: PembacaTiketBerkapasitas,
): KriteriaAksesTiket | null {
  if (pembaca.pegawaiId === null) return null;
  return {
    pegawaiId: pembaca.pegawaiId,
    tertutup:
      pembaca.superAdmin || pembaca.kepalaSatker || pembaca.kepalaBagianUmum,
    adminProvinsi: pembaca.adminProvinsi,
    petugasDiSatkerId: pembaca.petugasDiSatkerId,
  };
}

/** Implementasi in-memory rumus `terlihat` dan `dapatDijawab` (spec §7.3). */
export function evaluasiKriteria(
  k: KriteriaAksesTiket,
  t: TiketUntukKriteria,
): { terlihat: boolean; dapatDijawab: boolean } {
  const milikSendiri = t.pemilikPegawaiId === k.pegawaiId;
  const jalurTerbuka =
    !k.tertutup &&
    (t.jalur === "SATKER"
      ? k.adminProvinsi || t.satkerId === k.petugasDiSatkerId
      : provinsiTerbuka(k, t));
  const dapatDijawab =
    !milikSendiri &&
    !k.tertutup &&
    (t.jalur === "SATKER"
      ? t.satkerId === k.petugasDiSatkerId
      : provinsiTerbuka(k, t));
  return { terlihat: milikSendiri || jalurTerbuka, dapatDijawab };
}

function provinsiTerbuka(
  k: KriteriaAksesTiket,
  t: TiketUntukKriteria,
): boolean {
  return (
    k.adminProvinsi &&
    !t.dikecualikanPegawaiIds.includes(k.pegawaiId) &&
    t.satkerId !== k.petugasDiSatkerId
  );
}
