/** Profil lengkap "Data Saya" — data pribadi sendiri, PII sah untuk pemilik. */
export interface ProfilSaya {
  namaLengkap: string;
  nip: string;
  nipBps: string | null;
  jabatan: string;
  unitKerjaNama: string;
  golongan: string;
  golonganKode: string | null;
  jenjangNama: string | null;
  statusKepegawaian: string | null;
  status: string;
  tempatLahir: string | null;
  tanggalLahir: Date | null;
  jenisKelamin: string | null;
  agama: string | null;
  pendidikanTerakhir: string | null;
  tmtCpns: Date | null;
  tmtGolongan: Date | null;
  tmtJabatan: Date | null;
  tanggalMasuk: Date | null;
}

export interface RiwayatJabatanSayaRow {
  id: string;
  jabatan: string;
  unitKerjaNama: string;
  tglMulai: Date | null;
  tglSelesai: Date | null;
}

export interface DokumenSayaRow {
  id: string;
  nama: string;
  jenis: string;
  fileUrl: string;
}

export interface PenetapanPakSayaRow {
  id: string;
  tanggalPak: Date;
  golonganKode: string | null;
  nilaiPakLama: number;
  nilaiAkIntegrasi: number;
}

/** Usulan KP terbaru pegawai — untuk kartu status + gate siap usul. */
export interface UsulanSayaTerbaru {
  statusUsulan: string;
  statusAk: boolean;
  golonganAwalId: string | null;
  golonganTujuanId: string | null;
  statusDokumen: string;
  statusUjiKompetensi: string;
  periodeId: string | null;
  periodeNamaSnapshot: string | null;
  catatanVerifikator: string | null;
}

/**
 * Port query read-only halaman Data Saya (area PEGAWAI).
 * Implementasi Prisma ada di infrastructure/database/repositories/.
 */
export interface IDataSayaPageQuery {
  findProfilSaya(pegawaiId: string): Promise<ProfilSaya | null>;
  findRiwayatJabatanPaged(
    pegawaiId: string,
    skip: number,
    take: number
  ): Promise<{ rows: RiwayatJabatanSayaRow[]; total: number }>;
  listDokumen(pegawaiId: string): Promise<DokumenSayaRow[]>;
  findPenetapanPakPaged(
    pegawaiId: string,
    skip: number,
    take: number
  ): Promise<{ rows: PenetapanPakSayaRow[]; total: number }>;
  findUsulanTerbaru(pegawaiId: string): Promise<UsulanSayaTerbaru | null>;
}
