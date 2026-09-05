/**
 * Port baca opsi form pegawai: daftar pendek id+nama untuk dropdown, bukan
 * entitas penuh. Dipisah dari IPegawaiRepository karena entitas Pegawai
 * membawa PII (tempat/tanggal lahir, alamat, agama) yang tidak boleh
 * ikut terserialisasi ke Client Component hanya untuk memilih satker,
 * jenjang, golongan, atau atasan.
 */

export interface OpsiSatker {
  id: string;
  nama: string;
}

export interface OpsiJenjang {
  id: string;
  nama: string;
}

export interface OpsiGolongan {
  id: string;
  kode: string;
}

export interface OpsiPegawaiAktif {
  id: string;
  nama: string;
  /** Satker pegawai — dipakai pengelompokan kandidat anggota tim. */
  unitKerjaId: string;
}

export interface IOpsiPegawaiQuery {
  /** Satker pilihan form: unit aktif yang punya kode BPS, urut kode BPS. */
  findSatker(): Promise<OpsiSatker[]>;
  /** Nama satker untuk id tertentu — tanpa filter kode BPS (identitas unit). */
  findSatkerByIds(ids: string[]): Promise<OpsiSatker[]>;
  findJenjang(): Promise<OpsiJenjang[]>;
  findGolongan(): Promise<OpsiGolongan[]>;
  /** Pegawai aktif untuk kandidat atasan/anggota; `kecualiId` mengecualikan diri sendiri saat edit. */
  findPegawaiAktif(kecualiId?: string): Promise<OpsiPegawaiAktif[]>;
}
