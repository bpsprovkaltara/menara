import { AuthorizationError, type DomainError } from "@/core/errors/domain-error";
import type { DaftarTiketItem, KelompokTiket } from "@/core/repositories/ITiketStore";
import { evaluasiKriteria } from "@/core/services/akses-tiket";
import { err, ok, type Result } from "@/shared-kernel/result";
import type { DepsTiket } from "./deps";
import { muatKapasitas } from "./KapasitasLayanan";
import { UKURAN_HALAMAN } from "./ListTiketSaya";

export interface BarisAntrean extends DaftarTiketItem {
  peranSaya: "PENJAWAB" | "PEMBACA";
}

export class ListAntreanTiket {
  constructor(private readonly deps: DepsTiket) {}

  async execute(input: {
    userId: string;
    kelompok: KelompokTiket;
    page: number;
  }): Promise<Result<{ rows: BarisAntrean[]; total: number }, DomainError>> {
    const { kriteria, bolehAntrean } = await muatKapasitas(this.deps, input.userId);
    if (!kriteria || !bolehAntrean) {
      return err(new AuthorizationError("Anda tidak memiliki akses ke antrean layanan"));
    }

    const { rows, total } = await this.deps.tiket.daftarTiket(kriteria, "ANTREAN", {
      kelompok: input.kelompok,
      skip: (input.page - 1) * UKURAN_HALAMAN,
      take: UKURAN_HALAMAN,
    });
    // Urutan dari store diteruskan apa adanya.
    return ok({
      total,
      rows: rows.map((baris) => ({
        ...baris,
        peranSaya: evaluasiKriteria(kriteria, baris).dapatDijawab ? "PENJAWAB" : "PEMBACA",
      })),
    });
  }
}
