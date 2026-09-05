/**
 * Port baca bundle detail pegawai untuk halaman detail: profil entitas +
 * nama relasi (satker/jenjang/atasan) + akun login + riwayat jabatan
 * terpaginasi + keanggotaan tim aktif. Read-model lintas domain — bukan
 * tanggung jawab IPegawaiRepository yang mengembalikan entitas polos.
 */

import type { AppRole } from "@/generated/prisma/enums";
import type { Pegawai } from "@/core/entities/Pegawai";

/** Akun login pegawai — hanya field yang dirender panel Akses Akun. */
export interface AkunPegawaiRead {
  id: string;
  email: string;
  name: string;
  isActive: boolean;
  activeRole: AppRole;
  roles: { role: AppRole }[];
}

export interface RiwayatJabatanRead {
  id: string;
  jabatan: string;
  tglMulai: Date;
  tglSelesai: Date | null;
  unitKerjaNama: string;
}

/** Keanggotaan tim yang masih aktif — nama-nama siap tampil. */
export interface KeanggotaanAktifRead {
  id: string;
  timNama: string;
  satkerNama: string;
  jabatanPenugasanNama: string;
}

export interface PegawaiDetailData {
  pegawai: Pegawai;
  unitKerjaNama: string;
  jenjangNama: string | null;
  atasan: { id: string; namaLengkap: string } | null;
  userAkun: AkunPegawaiRead | null;
  riwayatJabatan: RiwayatJabatanRead[];
  totalRiwayatJabatan: number;
  keanggotaanAktif: KeanggotaanAktifRead[];
}

export interface IPegawaiDetailQuery {
  findDetail(input: {
    id: string;
    riwayatSkip: number;
    riwayatTake: number;
  }): Promise<PegawaiDetailData | null>;
}
