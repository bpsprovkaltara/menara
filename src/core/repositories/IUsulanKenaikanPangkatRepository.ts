import type {
  UsulanKenaikanPangkat,
  UsulanKenaikanPangkatProps,
} from "@/core/entities/UsulanKenaikanPangkat";
import type {
  StatusUsulan,
  StatusDokumen,
  StatusUjiKompetensi,
} from "@/generated/prisma/client";

export interface UsulanKenaikanPangkatFilter {
  pegawaiId?: string;
  statusUsulan?: StatusUsulan;
  /** Scope KEPALA (subtree) — join ke pegawai.unitKerjaId. */
  unitKerjaIds?: string[];
  page?: number;
  limit?: number;
}

export interface CreateUsulanDTO {
  id: string;
  pegawaiId: string;
  periodeId: string | null;
  golonganAwalId: string | null;
  golonganTujuanId: string | null;
  akSaatUsul: number;
  statusAk: boolean;
  statusDokumen: StatusDokumen;
  statusUjiKompetensi: StatusUjiKompetensi;
  statusUsulan: StatusUsulan;
  pegawaiNipSnapshot: string;
  pegawaiNamaSnapshot: string;
  golonganAwalKodeSnapshot: string | null;
  golonganTujuanKodeSnapshot: string | null;
  periodeNamaSnapshot: string | null;
  periodeTanggalEfektifSnapshot: Date | null;
  akFormulaVersion: string;
  computedAt: Date;
  catatanVerifikator: string | null;
  createdBy: string | null;
}

export interface UpdateUsulanDTO {
  id: string;
  periodeId?: string | null;
  golonganAwalId?: string | null;
  golonganTujuanId?: string | null;
  akSaatUsul?: number;
  statusAk?: boolean;
  statusDokumen?: StatusDokumen;
  statusUjiKompetensi?: StatusUjiKompetensi;
  statusUsulan?: StatusUsulan;
  catatanVerifikator?: string | null;
  updatedBy?: string | null;
}

export interface IUsulanKenaikanPangkatRepository {
  findById(id: string): Promise<UsulanKenaikanPangkat | null>;
  findAll(
    filter: UsulanKenaikanPangkatFilter
  ): Promise<{ data: UsulanKenaikanPangkat[]; total: number }>;
  /** Count active (non-terminal) usulan for a pegawai. */
  countActive(pegawaiId: string): Promise<number>;
  create(dto: CreateUsulanDTO): Promise<UsulanKenaikanPangkat>;
  update(dto: UpdateUsulanDTO): Promise<UsulanKenaikanPangkat>;
  delete(id: string): Promise<void>;
}

export type { UsulanKenaikanPangkatProps };
