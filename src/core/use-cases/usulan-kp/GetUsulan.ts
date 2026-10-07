/**
 * Modul: Use case ambil satu usulan kenaikan pangkat.
 * Tanggung jawab: Membaca satu usulan via store dan memetakan absen jadi
 * NotFoundError — route tidak lagi memegang repository langsung.
 */

import type { IUsulanKpStore } from "@/core/repositories/IUsulanKpStore";
import type { UsulanKenaikanPangkat } from "@/core/entities/UsulanKenaikanPangkat";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, err, type Result } from "@/shared-kernel/result";

export class GetUsulan {
  constructor(private readonly store: IUsulanKpStore) {}

  async execute(
    id: string
  ): Promise<Result<UsulanKenaikanPangkat, DomainError>> {
    const usulan = await this.store.findById(id);
    if (!usulan) {
      return err(new NotFoundError(`Usulan "${id}" tidak ditemukan.`));
    }
    return ok(usulan);
  }
}
