import { NotFoundError, type DomainError } from "@/core/errors/domain-error";
import type { IPesanWaStore } from "@/core/repositories/IPesanWaStore";
import { kodeAlasan, type HasilPesanWa } from "@/core/services/pesan-wa";
import { err, ok, type Result } from "@/shared-kernel/result";

const HASIL = { SENT: "TERKIRIM", FAILED: "GAGAL", EXPIRED: "KEDALUWARSA" } as const satisfies Record<string, HasilPesanWa>;

/** Callback new-reminder yang tanda tangannya sudah diperiksa route. */
export class CatatHasilPesanWa {
  constructor(private readonly store: IPesanWaStore) {}

  async execute(input: {
    notifikasiId: string;
    status: keyof typeof HASIL;
    galat: string | null;
  }): Promise<Result<{ dicatat: true }, DomainError>> {
    const dikenal = await this.store.catatCallback(
      input.notifikasiId,
      HASIL[input.status],
      input.galat === null ? null : kodeAlasan(input.galat),
    );
    // 404 membuat new-reminder mencoba lagi: callback bisa tiba sebelum ID-nya tersimpan.
    return dikenal ? ok({ dicatat: true }) : err(new NotFoundError("Notifikasi tidak dikenal"));
  }
}
