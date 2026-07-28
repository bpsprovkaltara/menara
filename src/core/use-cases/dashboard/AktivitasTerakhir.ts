import type { PrismaClient } from "@/generated/prisma/client";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

const AKSI_LABELS: Record<string, string> = {
  CREATE: "Ditambahkan",
  UPDATE: "Diubah",
  DELETE: "Dihapus",
  STATUS: "Status diubah",
};

const ENTITAS_LABELS: Record<string, string> = {
  ak_bulanan: "AK Bulanan",
  usulan_kp: "Usulan KP",
};

export interface AktivitasItem {
  aksi: string;
  entitas: string;
  nama: string;
  waktu: Date;
}

/**
 * Use-case dashboard: 8 aktivitas terbaru dari AuditLog, dipetakan ke nama
 * pegawai terkait. `entity`/`entityId` di AuditLog menunjuk baris AkBulanan
 * atau UsulanKenaikanPangkat (bukan pegawai langsung), jadi nama diresolusi
 * lewat satu query batch per jenis entitas.
 */
export class AktivitasTerakhir {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(): Promise<Result<AktivitasItem[], DomainError>> {
    const logs = await this.prisma.auditLog.findMany({
      where: { entity: { in: ["ak_bulanan", "usulan_kp"] } },
      orderBy: { occurredAt: "desc" },
      take: 8,
    });

    const akIds = logs.filter((l) => l.entity === "ak_bulanan").map((l) => l.entityId);
    const usulanIds = logs
      .filter((l) => l.entity === "usulan_kp")
      .map((l) => l.entityId);

    const [akRows, usulanRows] = await Promise.all([
      akIds.length
        ? this.prisma.akBulanan.findMany({
            where: { id: { in: akIds } },
            select: { id: true, pegawai: { select: { namaLengkap: true } } },
          })
        : Promise.resolve([]),
      usulanIds.length
        ? this.prisma.usulanKenaikanPangkat.findMany({
            where: { id: { in: usulanIds } },
            select: { id: true, pegawai: { select: { namaLengkap: true } } },
          })
        : Promise.resolve([]),
    ]);

    const namaById = new Map<string, string>();
    for (const r of akRows) namaById.set(r.id, r.pegawai.namaLengkap);
    for (const r of usulanRows) namaById.set(r.id, r.pegawai.namaLengkap);

    return ok(
      logs.flatMap((l) => {
        const nama = namaById.get(l.entityId);
        const aksi = AKSI_LABELS[l.action];
        const entitas = ENTITAS_LABELS[l.entity];
        if (!nama || !aksi || !entitas) return [];
        return [{ aksi, entitas, nama, waktu: l.occurredAt }];
      })
    );
  }
}
