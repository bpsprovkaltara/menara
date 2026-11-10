import type { AbkNameMappingInput, IAbkNameMappingStore } from "@/core/repositories/IAbkNameMappingStore";
import { ConflictError, DomainError, NotFoundError, ValidationError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { normalizeAbkPersonName } from "./import-match-employees";

export class KelolaPemetaanNama {
  constructor(private readonly store: IAbkNameMappingStore) {}
  async list() { return ok(await this.store.list()); }
  async options() { return ok(await this.store.options()); }

  async save(id: string | null, input: AbkNameMappingInput, actorId: string): Promise<Result<{ id: string }, DomainError>> {
    const data = { ...input, namaSumber: input.namaSumber.trim(), alasan: input.alasan.trim(), namaNormal: normalizeAbkPersonName(input.namaSumber) };
    if (!data.namaNormal || !data.alasan || !actorId) return err(new ValidationError("Nama sumber dan alasan wajib diisi."));
    try {
      return await this.store.transaction(async (tx) => {
        const before = id ? await tx.find(id) : null;
        if (id && !before) return err(new NotFoundError("Pemetaan tidak ditemukan."));
        if (!await tx.validTarget(data.satkerId, data.pegawaiId)) return err(new ValidationError("Pilih pegawai aktif pada satker aktif yang sama."));
        const existing = await tx.findKey(data.satkerId, data.namaNormal);
        if (existing && existing.id !== id) return err(new ConflictError("Ejaan sumber yang dinormalisasi sudah dipetakan pada satker ini."));
        const after = await tx.save(id, data);
        await tx.audit({ id: after.id, actorId, alasan: data.alasan, before, after });
        return ok({ id: after.id });
      });
    } catch (error) { if (error instanceof DomainError) return err(error); throw error; }
  }

  async remove(id: string, alasan: string, actorId: string): Promise<Result<null, DomainError>> {
    if (!alasan.trim() || !actorId) return err(new ValidationError("Alasan penghapusan wajib diisi."));
    try {
      return await this.store.transaction(async (tx) => {
        const before = await tx.find(id);
        if (!before) return err(new NotFoundError("Pemetaan tidak ditemukan."));
        await tx.remove(id);
        await tx.audit({ id, actorId, alasan: alasan.trim(), before, after: null });
        return ok(null);
      });
    } catch (error) { if (error instanceof DomainError) return err(error); throw error; }
  }
}
