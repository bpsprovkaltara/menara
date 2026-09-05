import {
  PenetapanPak,
  PenetapanPakProps,
} from "@/core/entities/PenetapanPak";

export interface PenetapanPakFilter {
  pegawaiId?: string;
  page?: number;
  limit?: number;
}

export interface CreatePenetapanPakDTO {
  id: string;
  pegawaiId: string;
  golonganId: string | null;
  tanggalPak: Date;
  nilaiPakLama: number;
  nilaiAkIntegrasi: number;
  bahanDinilai: string | null;
}

export interface UpdatePenetapanPakDTO {
  golonganId?: string | null;
  tanggalPak?: Date;
  nilaiPakLama?: number;
  nilaiAkIntegrasi?: number;
  bahanDinilai?: string | null;
}

export interface IPenetapanPakRepository {
  findById(id: string): Promise<PenetapanPak | null>;
  findAll(
    filter: PenetapanPakFilter
  ): Promise<{ data: PenetapanPak[]; total: number }>;
  /** Pegawai (dari daftar id) yang sudah punya penetapan PAK apa pun. */
  findPegawaiIdsDenganPenetapanPak(pegawaiIds: string[]): Promise<string[]>;
  create(dto: CreatePenetapanPakDTO): Promise<PenetapanPak>;
  update(id: string, dto: UpdatePenetapanPakDTO): Promise<PenetapanPak>;
  delete(id: string): Promise<void>;
}

export type { PenetapanPakProps };
