import { AuthorizationError, type DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import type { DepsTiket } from "./deps";

/** Pilihan pegawai untuk form surat tugas: semua satker, tanpa NIP. */
export class DaftarPegawaiPenerima {
  constructor(private readonly deps: DepsTiket) {}

  async execute(input: {
    userId: string;
  }): Promise<Result<Array<{ pegawaiId: string; nama: string; unitKerjaNama: string }>, DomainError>> {
    const { pegawaiId } = await this.deps.pembaca.muatPembaca(input.userId);
    if (pegawaiId === null) {
      return err(new AuthorizationError("Akun ini tidak tertaut data pegawai"));
    }
    const semua = await this.deps.pembaca.muatPegawaiAktif();
    return ok(
      semua.map(({ pegawaiId: id, nama, unitKerjaNama }) => ({ pegawaiId: id, nama, unitKerjaNama })),
    );
  }
}
