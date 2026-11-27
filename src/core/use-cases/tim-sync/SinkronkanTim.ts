/**
 * Pintu masuk sinkronisasi tim Kinara (tombol dan cron memanggil ini): tanpa cursor
 * -> snapshot awal; selain itu changes. `mode: "SNAPSHOT"` memaksa muat ulang penuh
 * (pemulihan; baris yang tak lagi dikirim Kinara dibuang). Changes yang meninggalkan
 * baris tak lengkap (changes tak memuat NIP/nama tim) diikuti snapshot otomatis.
 */
import type { DomainError } from "@/core/errors/domain-error";
import type { IKinaraTimSyncStore } from "@/core/repositories/IKinaraTimSyncStore";
import type { SinkronkanPerubahanTim } from "@/core/use-cases/tim-sync/SinkronkanPerubahanTim";
import type { HasilSinkronSnapshot, SinkronkanSnapshotTim } from "@/core/use-cases/tim-sync/SinkronkanSnapshotTim";
import { ok, type Result } from "@/shared-kernel/result";

export type ModeSinkron = "OTOMATIS" | "SNAPSHOT";

export class SinkronkanTim {
  constructor(
    private readonly snapshot: SinkronkanSnapshotTim,
    private readonly perubahan: SinkronkanPerubahanTim,
    private readonly store: IKinaraTimSyncStore,
  ) {}

  async execute(input: { actorId: string | null; mode?: ModeSinkron }): Promise<Result<HasilSinkronSnapshot, DomainError>> {
    const { actorId } = input;
    if (input.mode === "SNAPSHOT" || !(await this.store.baca()).cursor) return this.snapshot.execute({ actorId });
    const r = await this.perubahan.execute({ actorId });
    if (!r.ok) return r;
    if (r.value.status === "GAGAL") return r;
    if (r.value.tidakLengkap > 0) return this.snapshot.execute({ actorId });
    return ok(r.value);
  }
}
