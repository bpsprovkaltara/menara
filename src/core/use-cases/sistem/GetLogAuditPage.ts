import type {
  AuditLogFilter,
  AuditLogRow,
  ISistemPageQuery,
} from "@/core/repositories/ISistemPageQuery";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface LogAuditPageData {
  rows: AuditLogRow[];
  total: number;
  /** id user → nama, untuk kolom Aktor. */
  actorNames: Map<string, string>;
}

/** Data halaman Log Audit: baris terbaru + nama aktor. */
export class GetLogAuditPage {
  constructor(private readonly query: ISistemPageQuery) {}

  async execute(
    filter: AuditLogFilter
  ): Promise<Result<LogAuditPageData, DomainError>> {
    const { rows, total } = await this.query.findAuditLogPage(filter);
    const actorIds = [
      ...new Set(rows.map((r) => r.actorId).filter((v): v is string => !!v)),
    ];
    const actorNames = await this.query.findUserNamesByIds(actorIds);
    return ok({ rows, total, actorNames });
  }
}
