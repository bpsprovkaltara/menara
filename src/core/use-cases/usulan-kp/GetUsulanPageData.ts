import type {
  IPakQuery,
  PakUsulanRow,
} from "@/core/repositories/IPakQuery";
import type { AppRole, StatusUsulan } from "@/generated/prisma/enums";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";
import {
  allowedTransisiUsulan,
  type UsulanWorkflowStatus,
} from "@/shared/lib/usulan-gate";

export interface GetUsulanPageDataInput {
  statusUsulan?: StatusUsulan;
  skip: number;
  take: number;
  /** Peran aktor — menentukan transisi yang ditawarkan per baris. */
  actorRole: AppRole;
}

export interface GetUsulanPageDataResult {
  rows: Array<PakUsulanRow & { allowedTransitions: UsulanWorkflowStatus[] }>;
  total: number;
  countByStatus: Array<{ statusUsulan: StatusUsulan; count: number }>;
  periodeAktif: Array<{ id: string; nama: string }>;
  golongan: Array<{ id: string; kode: string }>;
}

/** Bundle data halaman usulan kenaikan pangkat: baris+total, hitung per status, opsi periode & golongan. */
export class GetUsulanPageData {
  constructor(private readonly query: IPakQuery) {}

  async execute(
    input: GetUsulanPageDataInput
  ): Promise<Result<GetUsulanPageDataResult, DomainError>> {
    const [page, countByStatus, periodeAktif, golongan] = await Promise.all([
      this.query.findUsulanPage(input),
      this.query.countUsulanByStatus(),
      this.query.listPeriodeAktifOptions(),
      this.query.listGolonganOptions(),
    ]);
    return ok({
      rows: page.rows.map((row) => ({
        ...row,
        allowedTransitions: allowedTransisiUsulan(
          row.statusUsulan,
          input.actorRole
        ),
      })),
      total: page.total,
      countByStatus,
      periodeAktif,
      golongan,
    });
  }
}
