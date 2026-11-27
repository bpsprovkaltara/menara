import type { StatusPegawai } from "@/generated/prisma/enums";

export interface PetugasLayananRow {
  id: string;
  satkerId: string;
  satkerNama: string;
  pegawaiId: string;
  pegawaiNama: string;
  tanggalMulai: Date;
  /** Eksklusif; `null` = masih berlaku tanpa batas. */
  tanggalSelesai: Date | null;
  ditetapkanOlehId: string | null;
  ditetapkanOlehNama: string | null;
  ditetapkanPada: Date;
}

export interface OpsiPetugasLayanan {
  satker: Array<{ id: string; nama: string }>;
  /** Pegawai aktif; `satkerId` = satker tempat ia bertugas. */
  pegawai: Array<{ id: string; nama: string; satkerId: string }>;
}

export interface TetapkanPetugasInput {
  satkerId: string;
  pegawaiId: string;
  tanggalMulai: Date;
  tanggalSelesai: Date | null;
  actorId: string | null;
}

/**
 * Port daftar petugas layanan. Penulisan dan audit log satu transaksi;
 * pemeriksaan masa bertumpuk dilakukan implementasi di dalam transaksi itu
 * (`ConflictError`), supaya dua permintaan serempak tidak lolos bersamaan.
 */
export interface IPetugasLayananStore {
  /** Semua baris (berlaku dan berakhir), satker lalu tanggal mulai terbaru dulu. */
  list(): Promise<PetugasLayananRow[]>;
  /** Pilihan satker dan pegawai aktif untuk formulir penetapan. */
  listOpsi(): Promise<OpsiPetugasLayanan>;
  findSatkerAktif(satkerId: string): Promise<{ id: string } | null>;
  /** Pegawai belum soft-deleted, status apa pun — status diperiksa use case. */
  findPegawai(pegawaiId: string): Promise<{
    id: string;
    namaLengkap: string;
    status: StatusPegawai;
    unitKerjaId: string;
  } | null>;
  findById(id: string): Promise<PetugasLayananRow | null>;
  tetapkanDenganAudit(input: TetapkanPetugasInput): Promise<PetugasLayananRow>;
  akhiriDenganAudit(
    id: string,
    tanggalSelesai: Date,
    actorId: string | null
  ): Promise<PetugasLayananRow>;
}
