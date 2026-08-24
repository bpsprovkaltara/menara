import type { AuditAction, Prisma } from "@/generated/prisma/client";

export type AuditEntityName =
  | "ak_bulanan"
  | "usulan_kp"
  | "penetapan_pak"
  | "pak_import_batch"
  | "unit_kerja"
  | "rekomendasi_kepala"
  | "fungsi_tim"
  | "tim_kerja"
  | "keanggotaan_tim";

/**
 * Catat satu baris audit dalam transaksi yang sama dengan mutasi.
 * Panggil selalu dengan `tx` dari `prisma.$transaction` — bukan prisma instance utama.
 */
export async function recordAuditLog(
  tx: Prisma.TransactionClient,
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
