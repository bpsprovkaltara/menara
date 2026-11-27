import type { AuditAction } from "@/generated/prisma/enums";

export type AuditEntityName =
  | "ak_bulanan"
  | "usulan_kp"
  | "penetapan_pak"
  | "pak_import_batch"
  | "unit_kerja"
  | "rekomendasi_kepala"
  | "fungsi_tim"
  | "tim_kerja"
  | "keanggotaan_tim"
  | "tiket"
  | "petugas_layanan"
  | "kinara_tim_sync";

/**
 * Port struktural transaksi untuk audit log: subset minimal kemampuan yang
 * dibutuhkan. `Prisma.TransactionClient` asli memenuhinya secara struktural,
 * sehingga core tidak perlu mengimpor tipe Prisma.
 *
 * ponytail: field entity/bebas-Json longgar (`string`/`unknown`) supaya
 * varian assignabilitas Prisma->port terpenuhi satu arah penuh; kontrak
 * ketat tetap dijaga signature publik recordAuditLog di bawah.
 */
export interface AuditLogTx {
  auditLog: {
    create(args: {
      data: {
        entity: string;
        entityId: string;
        action: AuditAction;
        actorId?: string | null;
        before?: unknown;
        after?: unknown;
        catatan?: string | null;
      };
    }): Promise<unknown>;
  };
}

/**
 * Catat satu baris audit dalam transaksi yang sama dengan mutasi.
 * Panggil selalu dengan `tx` dari `prisma.$transaction` — bukan prisma instance utama.
 */
export async function recordAuditLog(
  tx: AuditLogTx,
  opts: {
    entity: AuditEntityName;
    entityId: string;
    action: AuditAction;
    actorId?: string | null;
    before?: object | null;
    after?: object | null;
    catatan?: string | null;
  }
): Promise<void> {
  await tx.auditLog.create({
    data: {
      entity: opts.entity,
      entityId: opts.entityId,
      action: opts.action,
      actorId: opts.actorId ?? null,
      before: opts.before ?? undefined,
      after: opts.after ?? undefined,
      catatan: opts.catatan ?? null,
    },
  });
}
