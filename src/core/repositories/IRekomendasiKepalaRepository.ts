import type { ModulPoin } from "@/generated/prisma/enums";
import {
  RekomendasiKepala,
  RekomendasiKepalaProps,
} from "@/core/entities/RekomendasiKepala";

export interface RekomendasiKepalaFilter {
  periode?: string;
  modul?: ModulPoin;
  pegawaiId?: string;
  /** Scope KEPALA (subtree) — join ke pegawai.unitKerjaId. */
  unitKerjaIds?: string[];
}

export interface UpsertRekomendasiKepalaDTO {
  pegawaiId: string;
  periode: string;
  modul: ModulPoin;
  pengusulId: string;
  catatan?: string | null;
}

export interface IRekomendasiKepalaRepository {
  findById(id: string): Promise<RekomendasiKepala | null>;
  findOne(
    pegawaiId: string,
    periode: string,
    modul: ModulPoin,
    pengusulId: string
  ): Promise<RekomendasiKepala | null>;
  findAll(filter: RekomendasiKepalaFilter): Promise<RekomendasiKepala[]>;
  delete(id: string): Promise<void>;
}

export type { RekomendasiKepalaProps };
