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
import type { KinaraChangeItem, KinaraKeanggotaan } from "@/shared/validations/kinara-tim-sync.validation";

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
            kinaraPegawaiId: i.pegawaiId,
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
        data: { cursor: hasil.cursor, cursorJenis: "SNAPSHOT", status: "SUCCESS", lastSuccessAt: new Date(), leaseExpiresAt: null, summary: { ...ringkasan } },
      });
      await recordAuditLog(tx, { entity: "kinara_tim_sync", entityId: STATE_ID, action: "STATUS", actorId, after: { ...ringkasan } });
      return ringkasan;
    });
  }

  async tulisPerubahan(lease: LeaseSinkron, halaman: { items: KinaraChangeItem[]; nextCursor: string }, ttlMs: number): Promise<number> {
    return this.db.$transaction(
      async (tx) => {
        await this.pegang(tx, lease, ttlMs);
        const idUnit = [...new Set(halaman.items.map((i) => i.membership.tim?.unitKerja?.id).filter((x): x is string => !!x))];
        const unitAda = new Set((await tx.unitKerja.findMany({ where: { id: { in: idUnit }, deletedAt: null }, select: { id: true } })).map((u) => u.id));

        // Urut cursor Kinara; tiap entri memuat keadaan lengkap, jadi tulis ulang = hasil sama.
        for (const { membership: m } of halaman.items) {
          const tim = m.tim;
          const bersama = {
            kinaraPegawaiId: m.pegawaiId,
            isKetua: m.isKetua,
            tanggalMulai: new Date(m.tanggalMulai),
            tanggalSelesai: m.tanggalSelesai ? new Date(m.tanggalSelesai) : null,
            status: m.status,
            sumber: m.sumber,
            catatan: m.catatan,
            timId: m.timId,
            putaranSinkron: lease.putaran,
            disinkronPada: new Date(),
          };
          // Keanggotaan dihapus sendiri, atau timnya dihapus (TIM_DIHAPUS). Entri tanpa info hapus
          // (UBAH_STATUS/UBAH_PERAN/KELUAR tanpa tim) tidak boleh menimpa nilai yang sudah ada dengan null.
          const hapus = m.deletedAt ? new Date(m.deletedAt) : tim?.deletedAt ? new Date(tim.deletedAt) : null;
          const dataHapus = hapus ? { dihapusDiSumber: hapus } : {};
          // Field tim hanya ada pada TIM_DIUBAH/TIM_DIHAPUS; selain itu baris lama dibiarkan.
          const dataTim = tim
            ? {
                timNama: tim.name,
                unitKerjaId: tim.unitKerja && unitAda.has(tim.unitKerja.id) ? tim.unitKerja.id : null,
                unitKerjaNama: tim.unitKerja?.name ?? null,
                periodeNama: tim.periode?.name ?? null,
                periodeTahun: tim.periode?.year ?? null,
              }
            : {};
          // Changes tidak memuat NIP: baris baru memakai "" sampai dilengkapi saudara/snapshot.
          await tx.kinaraTimKeanggotaan.upsert({
            where: { id: m.id },
            create: { id: m.id, nip: "", timNama: "", ...bersama, ...dataHapus, ...dataTim },
            update: { ...bersama, ...dataHapus, ...dataTim },
          });
        }
        await tx.kinaraTimSyncState.update({ where: { id: STATE_ID }, data: { cursor: halaman.nextCursor, cursorJenis: "CHANGES" } });
        return halaman.items.length;
      },
      { timeout: 60_000 },
    );
  }

  /** Lengkapi dan cocokkan ulang baris dari data baris lain yang sudah dikenal (idempoten). */
  private async cocokkanUlang(tx: Prisma.TransactionClient): Promise<void> {
    // Orang yang sama (ID Kinara) di keanggotaan lain: pinjam NIP dan tautan pegawainya.
    await tx.$executeRaw`UPDATE kinara_tim_keanggotaan k SET nip = s.nip, pegawai_id = COALESCE(k.pegawai_id, s.pegawai_id) FROM (SELECT DISTINCT ON (kinara_pegawai_id) kinara_pegawai_id, nip, pegawai_id FROM kinara_tim_keanggotaan WHERE nip <> '' AND kinara_pegawai_id IS NOT NULL ORDER BY kinara_pegawai_id, (pegawai_id IS NULL)) s WHERE k.kinara_pegawai_id = s.kinara_pegawai_id AND k.nip = ''`;
    // Tim yang sama di keanggotaan lain: pinjam nama, unit, dan periode.
    await tx.$executeRaw`UPDATE kinara_tim_keanggotaan k SET tim_nama = s.tim_nama, unit_kerja_id = s.unit_kerja_id, unit_kerja_nama = s.unit_kerja_nama, periode_nama = s.periode_nama, periode_tahun = s.periode_tahun FROM (SELECT DISTINCT ON (tim_id) tim_id, tim_nama, unit_kerja_id, unit_kerja_nama, periode_nama, periode_tahun FROM kinara_tim_keanggotaan WHERE tim_nama <> '' ORDER BY tim_id, disinkron_pada DESC) s WHERE k.tim_id = s.tim_id AND k.tim_nama = ''`;
    // Pegawai yang baru masuk ke Menara: cocokkan lewat NIP.
    await tx.$executeRaw`UPDATE kinara_tim_keanggotaan k SET pegawai_id = p.id FROM pegawai p WHERE k.pegawai_id IS NULL AND k.nip <> '' AND p.nip = k.nip AND p.deleted_at IS NULL`;
  }

  async selesaikanPerubahan(lease: LeaseSinkron, hasil: { halaman: number }, actorId: string | null) {
    return this.db.$transaction(async (tx) => {
      await this.pegang(tx, lease, null);
      await this.cocokkanUlang(tx);
      const [total, belumCocok, dihapus, tidakLengkap] = await Promise.all([
        tx.kinaraTimKeanggotaan.count(),
        tx.kinaraTimKeanggotaan.count({ where: { pegawaiId: null } }),
        tx.kinaraTimKeanggotaan.count({ where: { dihapusDiSumber: { not: null } } }),
        tx.kinaraTimKeanggotaan.count({ where: { dihapusDiSumber: null, OR: [{ nip: "" }, { timNama: "" }] } }),
      ]);
      const ringkasan: RingkasanSinkron = { halaman: hasil.halaman, baris: total, belumCocok, dihapus, selesaiPada: new Date().toISOString() };
      await tx.kinaraTimSyncState.update({
        where: { id: STATE_ID },
        data: { status: "SUCCESS", lastSuccessAt: new Date(), leaseExpiresAt: null, summary: { ...ringkasan } },
      });
      await recordAuditLog(tx, { entity: "kinara_tim_sync", entityId: STATE_ID, action: "STATUS", actorId, after: { ...ringkasan } });
      return { ringkasan, tidakLengkap };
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
      cursorJenis: s?.cursorJenis === "CHANGES" ? "CHANGES" : "SNAPSHOT",
      lastSuccessAt: s?.lastSuccessAt ?? null,
      lastFailureAt: s?.lastFailureAt ?? null,
      lastFailureMessage: s?.lastFailureMessage ?? null,
      summary: (s?.summary as RingkasanSinkron | null | undefined) ?? null,
      totalBaris,
      belumCocok,
    };
  }
}
