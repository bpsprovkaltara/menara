import { randomUUID } from "crypto";
import type { PrismaClient, ModulPoin } from "@/generated/prisma/client";
import type { IRekomendasiKepalaRepository } from "@/core/repositories/IRekomendasiKepalaRepository";
import { RekomendasiKepala } from "@/core/entities/RekomendasiKepala";
import { AuthorizationError, NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { recordAuditLog } from "@/core/services/audit-log";

export interface UpsertRekomendasiKepalaInput {
  pegawaiId: string;
  periode: string;
  modul: ModulPoin;
  /** Pegawai id pengusul — FK `rekomendasi_kepala.pengusul_id`. */
  pengusulId: string;
  /** User id aktor untuk audit log (berbeda dari `pengusulId`, yang FK ke Pegawai). */
  actorId?: string | null;
  catatan?: string | null;
  /** Scope satker pengusul. `null` = tanpa batas (SUPER_ADMIN); `string[]` = dibatasi (KEPALA). */
  allowedUnitIds: string[] | null;
}

/**
 * Rekomendasi ringan KEPALA untuk kandidat mutasi/tugas belajar.
 * Security boundary: pegawai target wajib berada di subtree yang dipimpin
 * pengusul — dicek di sini, bukan hanya difilter di UI.
 *
 * A4: upsert + audit dalam satu `$transaction`.
 * ponytail: bypasses repo.upsert di jalur tx, seiras UpsertAkBulanan, untuk
 * menjamin atomisitas dengan audit.
 */
export class UpsertRekomendasiKepala {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: IRekomendasiKepalaRepository
  ) {}

  async execute(
    input: UpsertRekomendasiKepalaInput
  ): Promise<Result<RekomendasiKepala, DomainError>> {
    const pegawai = await this.prisma.pegawai.findFirst({
      where: { id: input.pegawaiId, deletedAt: null },
      select: { unitKerjaId: true },
    });
    if (!pegawai) {
      return err(
        new NotFoundError(`Pegawai "${input.pegawaiId}" tidak ditemukan.`)
      );
    }

    if (
      input.allowedUnitIds !== null &&
      !input.allowedUnitIds.includes(pegawai.unitKerjaId)
    ) {
      return err(
        new AuthorizationError(
          "Pegawai ini berada di luar unit kerja yang Anda pimpin."
        )
      );
    }

    const before = await this.repo.findOne(
      input.pegawaiId,
      input.periode,
      input.modul
    );

    const raw = await this.prisma.$transaction(async (tx) => {
      const result = await tx.rekomendasiKepala.upsert({
        where: {
          pegawaiId_periode_modul: {
            pegawaiId: input.pegawaiId,
            periode: input.periode,
            modul: input.modul,
          },
        },
        create: {
          id: before?.id ?? randomUUID(),
          pegawaiId: input.pegawaiId,
          periode: input.periode,
          modul: input.modul,
          pengusulId: input.pengusulId,
          catatan: input.catatan ?? null,
        },
        update: {
          pengusulId: input.pengusulId,
          catatan: input.catatan ?? null,
          deletedAt: null,
        },
      });
      await recordAuditLog(tx, {
        entity: "rekomendasi_kepala",
        entityId: result.id,
        action: before ? "UPDATE" : "CREATE",
        actorId: input.actorId ?? input.pengusulId,
        before: before ? before.toJSON() : null,
        after: {
          pegawaiId: result.pegawaiId,
          periode: result.periode,
          modul: result.modul,
          catatan: result.catatan,
        },
      });
      return result;
    });

    const saved = await this.repo.findById(raw.id);
    return ok(saved!);
  }
}
