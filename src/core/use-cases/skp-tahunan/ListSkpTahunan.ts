import {
  ISkpTahunanRepository,
  SkpTahunanFilter,
} from "@/core/repositories/ISkpTahunanRepository";
import { SkpTahunan } from "@/core/entities/SkpTahunan";

export interface ListSkpTahunanResult {
  data: SkpTahunan[];
  total: number;
}

export class ListSkpTahunan {
  constructor(private readonly repo: ISkpTahunanRepository) {}

  async execute(filter: SkpTahunanFilter = {}): Promise<ListSkpTahunanResult> {
    return this.repo.findAll(filter);
  }
}
