import {
  AuthorizationError,
  ConflictError,
  ValidationError,
  type DomainError,
} from "@/core/errors/domain-error";
import {
  periksaTransisiTiket,
  type AlasanTransisiDitolak,
  type StatusTiket,
} from "@/core/services/tiket-transisi";
import { err, ok, type Result } from "@/shared-kernel/result";
import { jamSekarang, type DepsTiket } from "./deps";
import { muatTiketBerizin } from "./muat-tiket-berizin";

function petakanAlasan(alasan: AlasanTransisiDitolak): DomainError {
  const details = { alasan };
  switch (alasan) {
    case "TIKET_DITUTUP":
      return new ConflictError("Tiket sudah ditutup", details);
    case "AKTOR":
      return new AuthorizationError("Anda tidak dapat mengubah status tiket ini", details);
    case "TIDAK_TERDAFTAR":
    case "CATATAN_WAJIB":
      return new ValidationError("Perubahan status tidak valid", details);
  }
}

export class UbahStatusTiket {
  constructor(private readonly deps: DepsTiket) {}

  async execute(input: {
    userId: string;
    tiketId: string;
    ke: StatusTiket;
    catatan?: string;
  }): Promise<Result<{ status: StatusTiket }, DomainError>> {
    const berizin = await muatTiketBerizin(this.deps, input.userId, input.tiketId);
    if (!berizin.ok) return berizin;
    const { tiket, pembaca, peranSaya } = berizin.value;

    // PEMBACA tidak punya aktor: periksaTransisiTiket menolaknya sebagai AKTOR.
    const aktor = peranSaya === "PEMBACA" ? null : peranSaya;
    const ditolak = periksaTransisiTiket({
      laci: tiket.laci,
      jenis: null,
      dari: tiket.status,
      ke: input.ke,
      aktor,
      catatan: input.catatan,
    });
    if (ditolak) return err(petakanAlasan(ditolak));

    const hasil = await this.deps.tiket.tulisPadaTiketTerbuka({
      tiketId: tiket.id,
      penulisPegawaiId: pembaca.pegawaiId as string, // dijamin non-null oleh muatTiketBerizin
      entri: {
        jenis: "PERUBAHAN_STATUS",
        isi: input.catatan ?? null,
        statusLama: tiket.status,
        statusBaru: input.ke,
      },
      set: {
        menungguPetugasSejak: null,
        aktivitasPetugasTerakhir: "now",
        status: input.ke,
        ditutupPada: "now",
      },
      pada: jamSekarang(this.deps),
      audit: {
        actorUserId: input.userId,
        action: "STATUS",
        before: { status: tiket.status },
        after: { status: input.ke },
      },
    });
    if (!hasil) {
      return err(
        new ConflictError("Status tiket sudah berubah", { alasan: "STATUS_SUDAH_BERUBAH" }),
      );
    }
    return ok({ status: input.ke });
  }
}
