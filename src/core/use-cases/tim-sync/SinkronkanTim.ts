/**
 * Pintu masuk sinkronisasi tim Kinara (tombol dan cron memanggil ini): tanpa cursor
 * -> snapshot awal; selain itu changes. `mode: "SNAPSHOT"` memaksa muat ulang penuh
 * (pemulihan; baris yang tak lagi dikirim Kinara dibuang).
 */
import type { DomainError } from "@/core/errors/domain-error";
import type { IKinaraTimSyncStore } from "@/core/repositories/IKinaraTimSyncStore";
import type { SinkronkanPerubahanTim } from "@/core/use-cases/tim-sync/SinkronkanPerubahanTim";
import type { HasilSinkronSnapshot, SinkronkanSnapshotTim } from "@/core/use-cases/tim-sync/SinkronkanSnapshotTim";
import type { Result } from "@/shared-kernel/result";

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
    return this.perubahan.execute({ actorId });
  }
}
