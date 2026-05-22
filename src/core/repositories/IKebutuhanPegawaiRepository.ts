import {
  KebutuhanPegawai,
  KebutuhanPegawaiProps,
} from "@/core/entities/KebutuhanPegawai";

export interface KebutuhanPegawaiFilter {
  formasiJabatanId?: string;
  satkerId?: string;
  tahun?: number;
  page?: number;
  limit?: number;
}

/** Rincian per jenjang yang dikirim saat menetapkan kebutuhan tahunan. */
export interface KebutuhanPegawaiDetailDTO {
  jenjangJabatanId: string;
  jumlah: number;
}

/**
 * Penetapan kebutuhan untuk satu `(formasiJabatan, tahun)`. Bersifat upsert —
 * memanggil ulang dengan pasangan yang sama menimpa angka & rincian sebelumnya.
 */
export interface SetKebutuhanPegawaiDTO {
  formasiJabatanId: string;
  tahun: number;
  kebutuhan: number;
  existing: number;
  detail: KebutuhanPegawaiDetailDTO[];
}

export interface IKebutuhanPegawaiRepository {
  findById(id: string): Promise<KebutuhanPegawai | null>;
  findAll(
    filter: KebutuhanPegawaiFilter
  ): Promise<{ data: KebutuhanPegawai[]; total: number }>;
  upsert(dto: SetKebutuhanPegawaiDTO): Promise<KebutuhanPegawai>;
  delete(id: string): Promise<void>;
}

export type { KebutuhanPegawaiProps };
