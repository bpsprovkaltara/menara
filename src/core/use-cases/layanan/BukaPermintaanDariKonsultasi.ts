import {
  AuthorizationError,
  ConflictError,
  type DomainError,
} from "@/core/errors/domain-error";
import type { KategoriPerubahanData } from "@/core/services/tiket-transisi";
import { err, ok, type Result } from "@/shared-kernel/result";
import { jamSekarang, type DepsTiket } from "./deps";
import { muatTiketBerizin } from "./muat-tiket-berizin";

export interface BukaPermintaanInput {
  userId: string;
  /** Konsultasi asal. */
  tiketId: string;
  jenisPermintaan: "PERUBAHAN_DATA";
  kategoriPerubahanData: KategoriPerubahanData;
  judul: string;
  uraian: string;
}

/**
 * Penjawab membuka permintaan dari konsultasi yang masih TERBUKA (spec §9.3 R2).
 * Tiket baru mewarisi pemilik, satker, jalur, dan snapshot pengecualian, sehingga
 * konsultasi jalur PROVINSI tidak bocor ke petugas satker lewat permintaannya.
 */
export class BukaPermintaanDariKonsultasi {
  constructor(private readonly deps: DepsTiket) {}

  async execute(input: BukaPermintaanInput): Promise<Result<{ id: string }, DomainError>> {
    const berizin = await muatTiketBerizin(this.deps, input.userId, input.tiketId);
    if (!berizin.ok) return berizin;
    const { tiket: asal, pegawaiId, peranSaya } = berizin.value;

    if (peranSaya !== "PENJAWAB") {
      return err(
        new AuthorizationError("Hanya penjawab yang dapat membuka permintaan", {
          alasan: "AKTOR",
        }),
      );
    }
    if (asal.laci !== "KONSULTASI" || asal.status !== "TERBUKA") {
      return err(
        new ConflictError("Permintaan hanya dapat dibuka dari konsultasi yang masih terbuka", {
          alasan: "ASAL_BUKAN_KONSULTASI_TERBUKA",
        }),
      );
    }

    const hasil = await this.deps.tiket.buatTiket({
      laci: "PERMINTAAN",
      jenisPermintaan: input.jenisPermintaan,
      kategoriPerubahanData: input.kategoriPerubahanData,
      asalTiketId: asal.id,
      judul: input.judul,
      uraian: input.uraian,
      pemilikPegawaiId: asal.pemilikPegawaiId,
      dibuatOlehPegawaiId: pegawaiId,
      satkerId: asal.satkerId,
      jalur: asal.jalur,
      dikecualikanPegawaiIds: asal.dikecualikanPegawaiIds,
      lampiran: [],
      aktivitasPetugasTerakhir: "now",
      pada: jamSekarang(this.deps),
      audit: {
        actorUserId: input.userId,
        action: "CREATE",
        before: null,
        after: { laci: "PERMINTAAN", jenisPermintaan: input.jenisPermintaan },
      },
    });
    return ok(hasil);
  }
}
