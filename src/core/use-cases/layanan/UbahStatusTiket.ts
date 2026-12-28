import {
  AuthorizationError,
  ConflictError,
  ValidationError,
  type DomainError,
} from "@/core/errors/domain-error";
import {
  STATUS_AKHIR,
  periksaTransisiTiket,
  wajibLampiranPetugas,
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
    case "LAMPIRAN_PETUGAS_WAJIB":
      return new ValidationError("Lampirkan berkas SK lebih dulu", details);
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
    const { tiket, pegawaiId, peranSaya } = berizin.value;

    // PEMBACA tidak punya aktor: periksaTransisiTiket menolaknya sebagai AKTOR.
    const aktor = peranSaya === "PEMBACA" ? null : peranSaya;
    // Lampiran tidak bisa dihapus (ADR 0015), jadi cek sebelum CAS tetap benar.
    const adaLampiranPetugas = wajibLampiranPetugas(tiket.laci, tiket.jenisPermintaan, input.ke)
      ? (await this.deps.tiket.muatUtas(tiket.id)).some(
          (e) => e.pengirim.pegawaiId !== tiket.pemilikPegawaiId && e.lampiran.length > 0,
        )
      : undefined;
    const ditolak = periksaTransisiTiket({
      laci: tiket.laci,
      jenis: tiket.jenisPermintaan,
      dari: tiket.status,
      ke: input.ke,
      aktor,
      catatan: input.catatan,
      adaLampiranPetugas,
    });
    if (ditolak) return err(petakanAlasan(ditolak));
    const olehPemilik = aktor === "PEMILIK";

    const hasil = await this.deps.tiket.tulisPadaTiketTerbuka({
      tiketId: tiket.id,
      penulisPegawaiId: pegawaiId,
      entri: {
        jenis: "PERUBAHAN_STATUS",
        isi: input.catatan ?? null,
        statusLama: tiket.status,
        statusBaru: input.ke,
      },
      set: {
        menungguPetugasSejak: null,
        ...(olehPemilik
          ? { aktivitasPemilikTerakhir: "now" as const }
          : { aktivitasPetugasTerakhir: "now" as const }),
        status: input.ke,
        // DIPROSES masih terbuka (surat tugas spec §4).
        ...(STATUS_AKHIR.has(input.ke) ? { ditutupPada: "now" as const } : {}),
      },
      beriTahuPemilik: !olehPemilik,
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
