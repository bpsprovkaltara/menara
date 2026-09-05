/**
 * Modul: GetKebutuhanFormData
 * Tanggung jawab: data form kebutuhan tahunan satu formasi — header formasi
 * + opsi jenjang (urutan ABK) + prefill kebutuhan (formasi, tahun) bila ada.
 */

import type { DomainError } from "@/core/errors/domain-error";
import type {
  IPerencanaanPageQuery,
  FormasiHeaderRow,
  KebutuhanExistingRow,
} from "@/core/repositories/IPerencanaanPageQuery";
import { ok, type Result } from "@/shared-kernel/result";

export interface GetKebutuhanFormDataResult {
  formasi: FormasiHeaderRow | null;
  jenjangOptions: { id: string; nama: string }[];
  existing: KebutuhanExistingRow | null;
}

export class GetKebutuhanFormData {
  constructor(private readonly query: IPerencanaanPageQuery) {}

  async execute(input: {
    formasiId: string;
    tahun: number;
  }): Promise<Result<GetKebutuhanFormDataResult, DomainError>> {
    const [formasi, jenjangOptions, existing] = await Promise.all([
      this.query.findFormasiHeader(input.formasiId),
      this.query.listJenjangPerencanaan(),
      this.query.findKebutuhanExisting(input.formasiId, input.tahun),
    ]);
    return ok({ formasi, jenjangOptions, existing });
  }
}
