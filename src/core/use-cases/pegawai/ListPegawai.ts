import { IPegawaiRepository, PegawaiFilter } from "@/core/repositories/IPegawaiRepository";
import { Pegawai } from "@/core/entities/Pegawai";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface ListPegawaiResult {
  data: Pegawai[];
  total: number;
}

export class ListPegawai {
  constructor(private readonly repo: IPegawaiRepository) {}

  async execute(filter: PegawaiFilter = {}): Promise<Result<ListPegawaiResult, DomainError>> {
    return ok(await this.repo.findAll(filter));
  }

  async executeByIds(ids: string[]): Promise<Result<Pegawai[], DomainError>> {
    return ok(await this.repo.findByIds(ids));
  }
}
