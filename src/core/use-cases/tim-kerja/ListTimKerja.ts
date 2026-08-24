import {
  ITimKerjaRepository,
  TimKerjaFilter,
} from "@/core/repositories/ITimKerjaRepository";
import { IKeanggotaanTimRepository } from "@/core/repositories/IKeanggotaanTimRepository";
import { IPegawaiRepository } from "@/core/repositories/IPegawaiRepository";
import { TimKerja } from "@/core/entities/TimKerja";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface ListTimKerjaInput {
  unitKerjaId?: string;
  /** Scope KEPALA (subtree) — meniru `PegawaiFilter`; tidak menimpa `unitKerjaId`. */
  unitKerjaIds?: string[];
  fungsiTimId?: string;
  search?: string;
  page?: number;
  take?: number;
}

export interface RingkasanTimKerja {
  /**
   * Ketua aktif tim; `null` bila belum ada. `nama` diresolusi dari
   * `IPegawaiRepository.findById` (`namaLengkap`) — `null` bila baris pegawai
   * tidak lagi ditemukan.
   */
  ketua: { pegawaiId: string; nama: string | null } | null;
  anggota: { total: number; primary: number; secondary: number };
}

export interface TimKerjaListItem {
  tim: TimKerja;
  ringkasan: RingkasanTimKerja;
}

export class ListTimKerja {
  constructor(
    private readonly timRepo: ITimKerjaRepository,
    private readonly keanggotaanRepo: IKeanggotaanTimRepository,
    private readonly pegawaiRepo: IPegawaiRepository,
  ) {}

  async execute(
    input: ListTimKerjaInput = {},
  ): Promise<Result<{ rows: TimKerjaListItem[]; total: number }, DomainError>> {
    const page = input.page ?? 1;
    const take = input.take ?? 20;
    const filter: TimKerjaFilter = {
      unitKerjaId: input.unitKerjaId,
      unitKerjaIds: input.unitKerjaIds,
      fungsiTimId: input.fungsiTimId,
      search: input.search,
      skip: (page - 1) * take,
      take,
    };

    const { rows, total } = await this.timRepo.findAll(filter);

    const items: TimKerjaListItem[] = [];
    for (const tim of rows) {
      const [ketuaKeanggotaan, anggota] = await Promise.all([
        this.keanggotaanRepo.findKetuaAktif(tim.id),
        this.timRepo.countAnggotaAktif(tim.id),
      ]);

      let ketua: RingkasanTimKerja["ketua"] = null;
      if (ketuaKeanggotaan) {
        const pegawai = await this.pegawaiRepo.findById(ketuaKeanggotaan.pegawaiId);
        ketua = {
          pegawaiId: ketuaKeanggotaan.pegawaiId,
          nama: pegawai?.namaLengkap ?? null,
        };
      }

      items.push({ tim, ringkasan: { ketua, anggota } });
    }

    return ok({ rows: items, total });
  }
}
