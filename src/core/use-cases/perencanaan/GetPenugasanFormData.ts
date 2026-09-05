/**
 * Modul: GetPenugasanFormData
 * Tanggung jawab: data form tambah penugasan satu formasi — header formasi
 * + pegawai aktif di satker formasi yang belum punya penugasan aktif.
 */

import type { DomainError } from "@/core/errors/domain-error";
import type {
  IPerencanaanPageQuery,
  FormasiHeaderRow,
  PegawaiNipOption,
} from "@/core/repositories/IPerencanaanPageQuery";
import { ok, type Result } from "@/shared-kernel/result";

export interface GetPenugasanFormDataResult {
  formasi: FormasiHeaderRow | null;
  pegawaiOptions: PegawaiNipOption[];
}

export class GetPenugasanFormData {
  constructor(private readonly query: IPerencanaanPageQuery) {}

  async execute(input: {
    formasiId: string;
  }): Promise<Result<GetPenugasanFormDataResult, DomainError>> {
    const formasi = await this.query.findFormasiHeader(input.formasiId);
    if (!formasi) return ok({ formasi: null, pegawaiOptions: [] });
    const pegawaiOptions = await this.query.findPegawaiTanpaPenugasanAktif(
      formasi.satkerId
    );
    return ok({ formasi, pegawaiOptions });
  }
}
