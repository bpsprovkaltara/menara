import type { IAkBulananStore } from "@/core/repositories/IAkBulananStore";
import { AkBulanan } from "@/core/entities/AkBulanan";
import { hitungAkFinal } from "@/shared/utils/pak";
import { NotFoundError, ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface UpsertAkBulananInput {
  pegawaiId: string;
  tahun: number;
  bulan: number;
  predikatSkpId?: string | null;
  akManual?: number | null;
  catatan?: string | null;
  createdBy?: string | null;
}

/**
 * Upsert capaian AK satu pegawai untuk satu bulan. Menghitung `akFinal`/`sumberAk`
 * via `hitungAkFinal` (prioritas manual → MANUAL, else predikat SKP → SKP).
 *
 * A4: mutasi dan audit log ditulis dalam satu transaksi — dijamin port
 * `IAkBulananStore.upsertDenganAudit`, bukan use case.
 */
export class UpsertAkBulanan {
  constructor(private readonly store: IAkBulananStore) {}

  async execute(
    input: UpsertAkBulananInput
  ): Promise<Result<AkBulanan, DomainError>> {
    if (input.akManual == null && !input.predikatSkpId) {
      return err(
        new ValidationError(
          "Isi salah satu: predikat SKP atau AK manual untuk bulan ini."
        )
      );
    }

    const pegawai = await this.store.findPegawaiKoefisien(input.pegawaiId);
    if (!pegawai) {
      return err(
        new NotFoundError(
          `Pegawai dengan id "${input.pegawaiId}" tidak ditemukan`
        )
      );
    }

    // Path SKP butuh koefisien jenjang + pengali predikat.
    let pengali = 0;
    const koefisienTahunan = pegawai.jenjangJabatan?.koefisienTahunan ?? null;
    if (input.akManual == null) {
      if (koefisienTahunan == null) {
        return err(
          new ValidationError(
            "Jenjang jabatan pegawai belum diisi; pakai AK manual atau lengkapi jenjang."
          )
        );
      }
      const predikat = await this.store.findPredikatPengali(
        input.predikatSkpId!
      );
      if (!predikat) {
        return err(
          new NotFoundError(
            `Predikat SKP dengan id "${input.predikatSkpId}" tidak ditemukan`
          )
        );
      }
      pengali = predikat.pengali;
    }

    const { akFinal, sumberAk } = hitungAkFinal({
      akManual: input.akManual,
      koefisienTahunan: koefisienTahunan ?? 0,
      pengali,
    });

    // Snapshot before untuk audit
    const before = await this.store.findAkBulananRingkas(
      input.pegawaiId,
      input.tahun,
      input.bulan
    );

    const predikatSkpId =
      input.akManual == null ? (input.predikatSkpId ?? null) : null;

    // A4: upsert + audit dalam satu transaksi (dijamin port)
    const raw = await this.store.upsertDenganAudit(
      {
        pegawaiId: input.pegawaiId,
        tahun: input.tahun,
        bulan: input.bulan,
        predikatSkpId,
        akManual: input.akManual ?? null,
        akFinal,
        sumberAk,
        catatan: input.catatan ?? null,
        createdBy: input.createdBy ?? null,
        existingId: before?.id ?? null,
      },
      {
        action: before ? "UPDATE" : "CREATE",
        actorId: input.createdBy ?? null,
        before: before
          ? {
              akFinal: before.akFinal,
              sumberAk: before.sumberAk,
              akManual: before.akManual,
            }
          : null,
        after: { akFinal, sumberAk, akManual: input.akManual ?? null },
      }
    );

    return ok(
      AkBulanan.reconstitute({
        id: raw.id,
        pegawaiId: raw.pegawaiId,
        tahun: raw.tahun,
        bulan: raw.bulan,
        predikatSkpId: raw.predikatSkpId,
        akManual: raw.akManual,
        akFinal: raw.akFinal,
        sumberAk: raw.sumberAk,
        catatan: raw.catatan,
        createdBy: raw.createdBy,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      })
    );
  }
}
