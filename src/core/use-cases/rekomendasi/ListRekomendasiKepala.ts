import type {
  IRekomendasiKepalaRepository,
  RekomendasiKepalaFilter,
} from "@/core/repositories/IRekomendasiKepalaRepository";
import type { RekomendasiKepala } from "@/core/entities/RekomendasiKepala";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";
import {
  jalurKepalaPegawai,
  statusRekomendasi,
  type StatusRekomendasi,
} from "@/core/services/status-rekomendasi";

export interface RekomendasiPegawai {
  pegawaiId: string;
  status: StatusRekomendasi;
  pemberi: RekomendasiKepala[];
}

/** Node unit kerja untuk penelusuran jalur kepala — subset `UnitKerja`. */
export type UnitKepalaNode = { id: string; parentId: string | null; kepalaId: string | null };

/** Penempatan satker pegawai untuk menghitung jalur kepala. */
export type PenempatanPegawai = { unitKerjaId: string };

export class ListRekomendasiKepala {
  constructor(
    private readonly repo: IRekomendasiKepalaRepository,
    private readonly loadUnitKepala: () => Promise<UnitKepalaNode[]>,
    private readonly loadUnitPegawai: (
      pegawaiIds: string[]
    ) => Promise<Map<string, PenempatanPegawai>>
  ) {}

  async execute(
    filter: RekomendasiKepalaFilter = {}
  ): Promise<Result<RekomendasiPegawai[], DomainError>> {
    const rows = await this.repo.findAll(filter);

    const byPegawai = new Map<string, RekomendasiKepala[]>();
    for (const row of rows) {
      const existing = byPegawai.get(row.pegawaiId);
      if (existing) {
        existing.push(row);
      } else {
        byPegawai.set(row.pegawaiId, [row]);
      }
    }

    if (byPegawai.size === 0) return ok([]);

    const units = await this.loadUnitKepala();
    const penempatanByPegawai = await this.loadUnitPegawai([...byPegawai.keys()]);

    const hasil: RekomendasiPegawai[] = [];
    for (const [pegawaiId, pemberi] of byPegawai) {
      const penempatan = penempatanByPegawai.get(pegawaiId);
      const jalur = penempatan
        ? jalurKepalaPegawai(units, {
            id: pegawaiId,
            unitKerjaId: penempatan.unitKerjaId,
          })
        : [];
      const status = statusRekomendasi(
        jalur,
        pemberi.map((r) => r.pengusulId)
      );
      hasil.push({ pegawaiId, status, pemberi });
    }

    return ok(hasil);
  }
}
