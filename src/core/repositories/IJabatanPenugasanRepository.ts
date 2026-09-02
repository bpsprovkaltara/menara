import { JabatanPenugasan, JabatanPenugasanProps } from "@/core/entities/JabatanPenugasan";

export interface CreateJabatanPenugasanDTO {
  kode: string;
  nama: string;
  deskripsi?: string | null;
  sortOrder?: number;
}

export interface UpdateJabatanPenugasanDTO {
  nama?: string;
  deskripsi?: string | null;
  sortOrder?: number;
}

export interface IJabatanPenugasanRepository {
  findById(id: string): Promise<JabatanPenugasan | null>;
  findByKode(kode: string): Promise<JabatanPenugasan | null>;
  list(filter?: { search?: string }): Promise<JabatanPenugasan[]>;
  create(dto: CreateJabatanPenugasanDTO): Promise<JabatanPenugasan>;
  update(id: string, dto: UpdateJabatanPenugasanDTO): Promise<JabatanPenugasan>;
  softDelete(id: string): Promise<void>;
  countSlotAktif(jabatanPenugasanId: string): Promise<number>;
}

export type { JabatanPenugasanProps };
