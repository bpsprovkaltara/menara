import type { JenisSkenario } from "@/generated/prisma/client";
import {
  SkenarioProyeksi,
  type SkenarioProyeksiProps,
  type DetailSkenarioProps,
} from "@/core/entities/SkenarioProyeksi";

export interface SaveSkenarioDTO {
  id?: string;
  pegawaiId: string;
  nama: string;
  jenis: JenisSkenario;
  tahunMulai: number;
  bulanMulai: number;
  predikatAsumsiId: string | null;
  catatan: string | null;
  createdBy: string | null;
  details: Omit<DetailSkenarioProps, "id" | "skenarioId">[];
}

export interface ISkenarioProyeksiRepository {
  findById(id: string): Promise<SkenarioProyeksi | null>;
  findByPegawai(pegawaiId: string): Promise<SkenarioProyeksi[]>;
  save(dto: SaveSkenarioDTO): Promise<SkenarioProyeksi>;
  delete(id: string): Promise<void>;
}

export type { SkenarioProyeksiProps, DetailSkenarioProps };
