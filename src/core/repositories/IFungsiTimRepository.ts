import { FungsiTim, FungsiTimProps } from "@/core/entities/FungsiTim";

export interface CreateFungsiTimDTO {
  kode: string;
  nama: string;
  deskripsi?: string | null;
  sortOrder?: number;
}

export interface UpdateFungsiTimDTO {
  nama?: string;
  deskripsi?: string | null;
  sortOrder?: number;
}

export interface IFungsiTimRepository {
  findById(id: string): Promise<FungsiTim | null>;
  findByKode(kode: string): Promise<FungsiTim | null>;
  list(filter?: { search?: string }): Promise<FungsiTim[]>;
  create(dto: CreateFungsiTimDTO): Promise<FungsiTim>;
  update(id: string, dto: UpdateFungsiTimDTO): Promise<FungsiTim>;
  softDelete(id: string): Promise<void>;
  countTimAktif(fungsiTimId: string): Promise<number>;
}

export type { FungsiTimProps };
