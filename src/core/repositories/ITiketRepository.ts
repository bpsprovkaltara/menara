import {
  KategoriTiket,
  StatusTiket,
  JenisPengajuanKepegawaian,
} from "@/generated/prisma/enums";
import { Tiket, TiketProps } from "@/core/entities/Tiket";

export interface TiketFilter {
  pembuatId?: string;
  kategori?: KategoriTiket;
  status?: StatusTiket;
  // Kalau diisi, hanya tiket SAPA_SDM milik pembuatId ini ATAU tiket yang
  // pembuatnya termasuk daftar pengelola yang dilewatkan use-case yang akan
  // ikut ditampilkan. Penyaringan privasi sesungguhnya dilakukan di use-case
  // (ListTiket), bukan di sini — repository ini murni akses data.
  excludeKategori?: KategoriTiket[];
  page?: number;
  limit?: number;
}

export interface CreateTiketDTO {
  id: string;
  kode: string;
  pembuatId: string;
  kategori: KategoriTiket;
  jenisPengajuan?: JenisPengajuanKepegawaian | null;
  judul: string;
  deskripsi: string;
}

export interface UpdateTiketDTO {
  status?: StatusTiket;
  ditanganiOlehId?: string | null;
}

export interface ITiketRepository {
  findById(id: string): Promise<Tiket | null>;
  findByKode(kode: string): Promise<Tiket | null>;
  findAll(filter: TiketFilter): Promise<{ data: Tiket[]; total: number }>;
  countByYear(year: number): Promise<number>;
  create(dto: CreateTiketDTO): Promise<Tiket>;
  update(id: string, dto: UpdateTiketDTO): Promise<Tiket>;
}

export type { TiketProps };
