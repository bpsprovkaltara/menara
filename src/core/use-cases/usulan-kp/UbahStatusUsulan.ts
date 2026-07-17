import type { PrismaClient } from "@/generated/prisma/client";
import type { IUsulanKenaikanPangkatRepository } from "@/core/repositories/IUsulanKenaikanPangkatRepository";
import type { UsulanKenaikanPangkat } from "@/core/entities/UsulanKenaikanPangkat";
import { AppRole, type StatusUsulan } from "@/generated/prisma/client";
import {
  AuthorizationError,
  ConflictError,
  NotFoundError,
} from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, err, type Result } from "@/shared-kernel/result";
import {
  validateGateSiapUsul,
  validateUsulanStatusTransition,
  validateUsulanTransitionActor,
} from "@/shared/lib/usulan-gate";
import { hitungAkUsulan } from "./hitung-ak-usulan";
import { recordAuditLog } from "@/core/services/audit-log";

export interface UbahStatusUsulanInput {
  id: string;
  statusUsulan: StatusUsulan;
  catatanVerifikator?: string | null;
  updatedBy?: string | null;
  /** Peran aktor — menentukan transisi mana yang boleh dilakukan (gate KEPALA). */
  actorRole: AppRole;
  /** Scope satker aktor. `null` = tanpa batas (SUPER_ADMIN/ADMIN); `string[]` = dibatasi (KEPALA). */
  actorAllowedUnitIds: string[] | null;
}

export class UbahStatusUsulan {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: IUsulanKenaikanPangkatRepository
  ) {}

  async execute(
    input: UbahStatusUsulanInput
  ): Promise<Result<UsulanKenaikanPangkat, DomainError>> {
    const usulan = await this.repo.findById(input.id);
    if (!usulan) {
      return err(new NotFoundError(`Usulan "${input.id}" tidak ditemukan.`));
    }

    const transitionBlocker = validateUsulanStatusTransition(
      usulan.statusUsulan,
      input.statusUsulan
    );
    if (transitionBlocker) {
      return err(new ConflictError(transitionBlocker));
    }

    const actorBlocker = validateUsulanTransitionActor(
      usulan.statusUsulan,
      input.statusUsulan,
      input.actorRole
    );
    if (actorBlocker) {
      return err(new AuthorizationError(actorBlocker));
    }

    // Security boundary: KEPALA hanya boleh mengubah status usulan pegawai di
    // dalam subtree yang dipimpinnya. `null` = tanpa batas (SUPER_ADMIN/ADMIN).
    if (input.actorAllowedUnitIds !== null) {
      const pegawai = await this.prisma.pegawai.findUnique({
        where: { id: usulan.pegawaiId },
        select: { unitKerjaId: true },
      });
      if (!pegawai || !input.actorAllowedUnitIds.includes(pegawai.unitKerjaId)) {
        return err(
          new AuthorizationError(
            "Usulan ini berada di luar unit kerja yang Anda pimpin."
          )
        );
      }
    }

    // A1: recompute akSaatUsul + statusAk live before gating SIAP_USUL/DIUSULKAN
    let freshAkSaatUsul = usulan.akSaatUsul;
    let freshStatusAk = usulan.statusAk;

    if (input.statusUsulan === "SIAP_USUL" || input.statusUsulan === "DIUSULKAN") {
      const hasPenetapanPak =
        (await this.prisma.penetapanPak.count({ where: { pegawaiId: usulan.pegawaiId } })) > 0;

      // Live recompute — prevents stale snapshot from allowing bad transition
      const { akSaatUsul: liveAk, statusAk: liveStatus } = await hitungAkUsulan(
        this.prisma,
        usulan.pegawaiId,
        usulan.golonganAwalId
      );
      freshAkSaatUsul = liveAk;
      freshStatusAk = liveStatus;

      const blocker = validateGateSiapUsul(
        {
          statusAk: freshStatusAk,
          golonganAwalId: usulan.golonganAwalId,
          golonganTujuanId: usulan.golonganTujuanId,
          statusDokumen: usulan.statusDokumen,
          statusUjiKompetensi: usulan.statusUjiKompetensi,
          periodeId: usulan.periodeId,
        },
        hasPenetapanPak
      );

      if (blocker) {
        return err(new ConflictError(blocker));
      }
    }

    // A4: wrap update + audit in one transaction; re-fetch for related-entity data
    // ponytail: bypasses repo.update to achieve atomicity with audit insert
    const before = usulan.toJSON();
    await this.prisma.$transaction(async (tx) => {
      await tx.usulanKenaikanPangkat.update({
        where: { id: input.id },
        data: {
          statusUsulan: input.statusUsulan,
          akSaatUsul: freshAkSaatUsul,
          statusAk: freshStatusAk,
          ...(input.catatanVerifikator !== undefined && {
            catatanVerifikator: input.catatanVerifikator,
          }),
          updatedBy: input.updatedBy ?? null,
        },
      });
      if (before.statusUsulan !== input.statusUsulan) {
        await tx.usulanStatusHistory.create({
          data: {
            usulanId: input.id,
            fromStatus: before.statusUsulan,
            toStatus: input.statusUsulan,
            actorId: input.updatedBy ?? null,
            catatan: input.catatanVerifikator ?? null,
          },
        });
      }
      await recordAuditLog(tx, {
        entity: "usulan_kp",
        entityId: input.id,
        action: "STATUS",
        actorId: input.updatedBy ?? null,
        before,
        after: {
          statusUsulan: input.statusUsulan,
          akSaatUsul: freshAkSaatUsul,
          statusAk: freshStatusAk,
        },
      });
    });

    const updated = await this.repo.findById(input.id);
    return ok(updated!);
  }
}
