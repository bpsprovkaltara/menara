import {
  IKebutuhanPegawaiRepository,
  KebutuhanPegawaiFilter,
} from "@/core/repositories/IKebutuhanPegawaiRepository";
import { KebutuhanPegawai } from "@/core/entities/KebutuhanPegawai";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface ListKebutuhanPegawaiResult {
  data: KebutuhanPegawai[];
  total: number;
}

export class ListKebutuhanPegawai {
  constructor(private readonly repo: IKebutuhanPegawaiRepository) {}

  async execute(
    filter: KebutuhanPegawaiFilter = {}
  ): Promise<Result<ListKebutuhanPegawaiResult, DomainError>> {
    return ok(await this.repo.findAll(filter));
  }
}
