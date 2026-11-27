import type { AppRole } from "@/generated/prisma/enums";
import type { IRiwayatTimQuery, RiwayatTimBaris } from "@/core/repositories/IRiwayatTimQuery";
import { AuthorizationError, type DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface PenampilRiwayatTim {
  role: AppRole;
  pegawaiId: string | null;
  /** Scope KEPALA: `null` tanpa batas, `[]` kosong sah (tidak melihat apa pun). */
  scope: string[] | null;
}

export interface RiwayatTimPegawai {
  baris: RiwayatTimBaris[];
  sinkronTerakhir: Date | null;
}

/**
 * Riwayat tim satu pegawai. Hak lihat riwayat dan catatan satu aturan:
 * pegawai miliknya sendiri, ADMIN/SUPER_ADMIN semua, KEPALA hanya subtree unitnya.
 * Penampil yang tidak berhak ditolak sebelum query dijalankan, jadi catatan tidak pernah dibaca untuknya.
 */
export class BacaRiwayatTimPegawai {
  constructor(private readonly query: IRiwayatTimQuery) {}

  async execute(input: {
    penampil: PenampilRiwayatTim;
    pegawaiId: string;
    unitKerjaId: string | null;
  }): Promise<Result<RiwayatTimPegawai, DomainError>> {
    const { penampil, pegawaiId, unitKerjaId } = input;
    const berhak =
      penampil.role === "SUPER_ADMIN" ||
      penampil.role === "ADMIN" ||
      (penampil.role === "PEGAWAI" && penampil.pegawaiId !== null && penampil.pegawaiId === pegawaiId) ||
      (penampil.role === "KEPALA" && unitKerjaId !== null && (penampil.scope ?? []).includes(unitKerjaId));
    if (!berhak) return err(new AuthorizationError("Tidak berhak melihat riwayat tim pegawai ini."));

    const [baris, sinkronTerakhir] = await Promise.all([
      this.query.daftar(pegawaiId),
      this.query.sinkronTerakhir(),
    ]);
    return ok({ baris, sinkronTerakhir });
  }
}
