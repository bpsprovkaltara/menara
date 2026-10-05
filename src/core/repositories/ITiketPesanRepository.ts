import { TiketPesan } from "@/core/entities/TiketPesan";

export interface CreateTiketPesanDTO {
  id: string;
  tiketId: string;
  pengirimId: string;
  isi: string;
}

export interface ITiketPesanRepository {
  findByTiketId(tiketId: string): Promise<TiketPesan[]>;
  create(dto: CreateTiketPesanDTO): Promise<TiketPesan>;
}
