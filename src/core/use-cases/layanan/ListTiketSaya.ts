import type { DomainError } from "@/core/errors/domain-error";
import type { DaftarTiketItem, KelompokTiket } from "@/core/repositories/ITiketStore";
import { ok, type Result } from "@/shared-kernel/result";
import type { DepsTiket } from "./deps";
import { muatKapasitas } from "./KapasitasLayanan";

export const UKURAN_HALAMAN = 20;

export interface DaftarSaya {
  rows: DaftarTiketItem[];
  total: number;
  punyaPegawai: boolean;
}

export class ListTiketSaya {
  constructor(private readonly deps: DepsTiket) {}

  async execute(input: {
    userId: string;
    kelompok: KelompokTiket;
    page: number;
  }): Promise<Result<DaftarSaya, DomainError>> {
    const { kriteria } = await muatKapasitas(this.deps, input.userId);
    if (!kriteria) return ok({ rows: [], total: 0, punyaPegawai: false });
    const hasil = await this.deps.tiket.daftarTiket(kriteria, "SAYA", {
      kelompok: input.kelompok,
      skip: (input.page - 1) * UKURAN_HALAMAN,
      take: UKURAN_HALAMAN,
    });
    return ok({ ...hasil, punyaPegawai: true });
  }
}
