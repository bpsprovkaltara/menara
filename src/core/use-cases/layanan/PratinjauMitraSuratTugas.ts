import { AuthorizationError, DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import type { DepsTiket } from "./deps";

export interface PratinjauMitra {
  rows: Array<{ nama: string; posisi: string; sobatId: string | null }>;
  dilewati: number;
}

/** Pembaca ekspor mitra; melempar `ValidationError` bila berkas tidak dikenali. */
export type PembacaEksporMitra = (buffer: Buffer) => PratinjauMitra;

/**
 * Pratinjau impor mitra (spec surat tugas §7). Hak yang sama dengan membuat
 * permintaan: akun harus tertaut pegawai. Tidak menyimpan apa pun.
 */
export class PratinjauMitraSuratTugas {
  constructor(
    private readonly deps: Pick<DepsTiket, "pembaca">,
    private readonly baca: PembacaEksporMitra,
  ) {}

  async execute(input: { userId: string; buffer: Buffer }): Promise<Result<PratinjauMitra, DomainError>> {
    const { pegawaiId } = await this.deps.pembaca.muatPembaca(input.userId);
    if (pegawaiId === null) {
      return err(new AuthorizationError("Akun ini tidak tertaut data pegawai"));
    }
    try {
      return ok(this.baca(input.buffer));
    } catch (e) {
      if (e instanceof DomainError) return err(e);
      throw e;
    }
  }
}
