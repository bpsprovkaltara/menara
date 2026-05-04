import { IPegawaiRepository, PegawaiFilter } from "@/core/repositories/IPegawaiRepository";
import { Pegawai } from "@/core/entities/Pegawai";

export interface ListPegawaiResult {
  data: Pegawai[];
  total: number;
}

export class ListPegawai {
  constructor(private readonly repo: IPegawaiRepository) {}

  async execute(filter: PegawaiFilter = {}): Promise<ListPegawaiResult> {
    return this.repo.findAll(filter);
  }

  async executeByIds(ids: string[]): Promise<Pegawai[]> {
    return this.repo.findByIds(ids);
  }
}
