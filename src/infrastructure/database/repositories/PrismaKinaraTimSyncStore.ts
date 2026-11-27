/**
 * Modul: PrismaKinaraTimSyncStore
 * Tanggung jawab: Implementasi port IKinaraTimSyncStore. SATU-SATUNYA penulis tabel
 * `kinara_tim_keanggotaan` (salinan baca). Lease dengan fencing token: setiap tulis
 * mengunci baris keadaan dengan `UPDATE ... WHERE fencing_token = $token` di dalam
 * transaksinya, sehingga pemegang lease lama tidak bisa menulis setelah lease diambil.
 * Semua waktu lease dihitung di database (UTC) agar tidak bergantung jam aplikasi.
 */

import { randomUUID } from "node:crypto";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import {
  LeaseHilangError,
  type IKinaraTimSyncStore,
  type KeadaanSinkron,
  type LeaseSinkron,
  type RingkasanSinkron,
  type StatusSinkron,
} from "@/core/repositories/IKinaraTimSyncStore";
import { recordAuditLog } from "@/core/services/audit-log";
import type { KinaraKeanggotaan } from "@/shared/validations/kinara-tim-sync.validation";

const STATE_ID = "tim-keanggotaan";

export class PrismaKinaraTimSyncStore implements IKinaraTimSyncStore {
  constructor(private readonly db: PrismaClient) {}

  async ambilLease(ttlMs: number): Promise<LeaseSinkron | null> {
    await this.db.kinaraTimSyncState.createMany({ data: [{ id: STATE_ID }], skipDuplicates: true });
    const rows = await this.db.$queryRaw<Array<{ fencing_token: number }>>`
      UPDATE kinara_tim_sync_state
      SET fencing_token = fencing_token + 1,
          status = 'RUNNING',
          lease_expires_at = (now() AT TIME ZONE 'UTC') + (${ttlMs}::double precision * interval '1 millisecond')
      WHERE id = ${STATE_ID}
        AND (lease_expires_at IS NULL OR lease_expires_at < (now() AT TIME ZONE 'UTC'))
      RETURNING fencing_token`;
    return rows[0] ? { token: rows[0].fencing_token, putaran: randomUUID() } : null;
  }

  /** Kunci baris keadaan sebagai pemegang lease yang sah, lalu (opsional) perpanjang. */
  private async pegang(tx: Prisma.TransactionClient, lease: LeaseSinkron, ttlMs: number | null): Promise<void> {
    const n = await tx.$executeRaw`
      UPDATE kinara_tim_sync_state
      SET lease_expires_at = CASE WHEN ${ttlMs}::double precision IS NULL THEN lease_expires_at
        ELSE (now() AT TIME ZONE 'UTC') + (${ttlMs}::double precision * interval '1 millisecond') END
      WHERE id = ${STATE_ID} AND fencing_token = ${lease.token} AND status = 'RUNNING'
        AND lease_expires_at > (now() AT TIME ZONE 'UTC')`;
    if (n === 0) throw new LeaseHilangError();
  }

  async tulisHalaman(lease: LeaseSinkron, items: KinaraKeanggotaan[], ttlMs: number): Promise<number> {
    return this.db.$transaction(
      async (tx) => {
        await this.pegang(tx, lease, ttlMs);
        const idPegawai = [...new Set(items.map((i) => i.pegawai.menaraPegawaiId).filter((x): x is string => !!x))];
        const nip = [...new Set(items.map((i) => i.pegawai.nip))];
        const idUnit = [...new Set(items.map((i) => i.tim.unitKerja?.id).filter((x): x is string => !!x))];
        const [pegawai, unit] = await Promise.all([
          tx.pegawai.findMany({
            where: { deletedAt: null, OR: [{ id: { in: idPegawai } }, { nip: { in: nip } }] },
            select: { id: true, nip: true },
          }),
          tx.unitKerja.findMany({ where: { id: { in: idUnit }, deletedAt: null }, select: { id: true } }),
        ]);
        const dariId = new Set(pegawai.map((p) => p.id));
        const dariNip = new Map(pegawai.map((p) => [p.nip, p.id]));
        const unitAda = new Set(unit.map((u) => u.id));

        for (const i of items) {
          const menara = i.pegawai.menaraPegawaiId;
          const data = {
            pegawaiId: (menara && dariId.has(menara) ? menara : dariNip.get(i.pegawai.nip)) ?? null,
            nip: i.pegawai.nip,
            isKetua: i.isKetua,
            tanggalMulai: new Date(i.tanggalMulai),
            tanggalSelesai: i.tanggalSelesai ? new Date(i.tanggalSelesai) : null,
            status: i.status,
            sumber: i.sumber,
            catatan: i.catatan,
            timId: i.timId,
            timNama: i.tim.name,
            unitKerjaId: i.tim.unitKerja && unitAda.has(i.tim.unitKerja.id) ? i.tim.unitKerja.id : null,
            unitKerjaNama: i.tim.unitKerja?.name ?? null,
            periodeNama: i.tim.periode?.name ?? null,
            periodeTahun: i.tim.periode?.year ?? null,
            dihapusDiSumber: i.deletedAt ? new Date(i.deletedAt) : null,
            putaranSinkron: lease.putaran,
            disinkronPada: new Date(),
          };
          await tx.kinaraTimKeanggotaan.upsert({ where: { id: i.id }, create: { id: i.id, ...data }, update: data });
        }
        return items.length;
      },
      { timeout: 60_000 },
    );
  }

  async selesaikanSnapshot(
    lease: LeaseSinkron,
    hasil: { cursor: string; halaman: number; baris: number },
    actorId: string | null,
  ): Promise<RingkasanSinkron> {
    return this.db.$transaction(async (tx) => {
      await this.pegang(tx, lease, null);
      // Snapshot penuh: baris yang tidak disentuh putaran ini sudah ditarik di Kinara.
      const dihapus = (await tx.kinaraTimKeanggotaan.deleteMany({ where: { putaranSinkron: { not: lease.putaran } } })).count;
      const [total, belumCocok] = await Promise.all([
        tx.kinaraTimKeanggotaan.count(),
        tx.kinaraTimKeanggotaan.count({ where: { pegawaiId: null } }),
      ]);
      const ringkasan: RingkasanSinkron = {
        halaman: hasil.halaman,
        baris: total,
        belumCocok,
        dihapus,
        selesaiPada: new Date().toISOString(),
      };
      await tx.kinaraTimSyncState.update({
        where: { id: STATE_ID },
        data: { cursor: hasil.cursor, status: "SUCCESS", lastSuccessAt: new Date(), leaseExpiresAt: null, summary: { ...ringkasan } },
      });
      await recordAuditLog(tx, { entity: "kinara_tim_sync", entityId: STATE_ID, action: "STATUS", actorId, after: { ...ringkasan } });
      return ringkasan;
    });
  }

  async catatGagal(lease: LeaseSinkron, pesan: string, actorId: string | null): Promise<void> {
    await this.db.$transaction(async (tx) => {
      const { count } = await tx.kinaraTimSyncState.updateMany({
        where: { id: STATE_ID, fencingToken: lease.token },
        data: { status: "FAILED", lastFailureAt: new Date(), lastFailureMessage: pesan, leaseExpiresAt: null },
      });
      if (count === 0) return;
      await recordAuditLog(tx, { entity: "kinara_tim_sync", entityId: STATE_ID, action: "STATUS", actorId, after: { status: "FAILED", pesan } });
    });
  }

  async baca(): Promise<KeadaanSinkron> {
    const [s, totalBaris, belumCocok] = await Promise.all([
      this.db.kinaraTimSyncState.findUnique({ where: { id: STATE_ID } }),
      this.db.kinaraTimKeanggotaan.count(),
      this.db.kinaraTimKeanggotaan.count({ where: { pegawaiId: null } }),
    ]);
    return {
      status: (s?.status as StatusSinkron | undefined) ?? "IDLE",
      cursor: s?.cursor ?? null,
      lastSuccessAt: s?.lastSuccessAt ?? null,
      lastFailureAt: s?.lastFailureAt ?? null,
      lastFailureMessage: s?.lastFailureMessage ?? null,
      summary: (s?.summary as RingkasanSinkron | null | undefined) ?? null,
      totalBaris,
      belumCocok,
    };
  }
}
