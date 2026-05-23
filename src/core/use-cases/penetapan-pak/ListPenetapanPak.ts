import {
  IPenetapanPakRepository,
  PenetapanPakFilter,
} from "@/core/repositories/IPenetapanPakRepository";
import { PenetapanPak } from "@/core/entities/PenetapanPak";

export interface ListPenetapanPakResult {
  data: PenetapanPak[];
  total: number;
}

export class ListPenetapanPak {
  constructor(private readonly repo: IPenetapanPakRepository) {}

  async execute(
    filter: PenetapanPakFilter = {}
  ): Promise<ListPenetapanPakResult> {
    return this.repo.findAll(filter);
  }
}
