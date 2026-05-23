import {
  ProfilPengembangan,
  ProfilPengembanganProps,
} from "@/core/entities/ProfilPengembangan";

/**
 * Penetapan profil pengembangan satu pegawai. Bersifat upsert — relasi 1-1
 * dengan `pegawai` (`pegawai_id` unik).
 */
export interface SetProfilPengembanganDTO {
  pegawaiId: string;
  statusPasangan: string | null;
  statusOrangTua: string | null;
  pengalamanKetuaTim: boolean;
  pengelolaAnggaran: boolean;
  agenPerubahan: string | null;
  statusIst: string | null;
  statusTbIb: string | null;
}

export interface IProfilPengembanganRepository {
  findByPegawaiId(pegawaiId: string): Promise<ProfilPengembangan | null>;
  upsert(dto: SetProfilPengembanganDTO): Promise<ProfilPengembangan>;
}

export type { ProfilPengembanganProps };
