import {
  IKebutuhanPegawaiRepository,
  KebutuhanPegawaiFilter,
} from "@/core/repositories/IKebutuhanPegawaiRepository";
import { KebutuhanPegawai } from "@/core/entities/KebutuhanPegawai";

export interface ListKebutuhanPegawaiResult {
  data: KebutuhanPegawai[];
  total: number;
}

export class ListKebutuhanPegawai {
  constructor(private readonly repo: IKebutuhanPegawaiRepository) {}

  async execute(
    filter: KebutuhanPegawaiFilter = {}
  ): Promise<ListKebutuhanPegawaiResult> {
    return this.repo.findAll(filter);
  }
}
