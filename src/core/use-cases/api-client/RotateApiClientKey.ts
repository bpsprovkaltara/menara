import { ConflictError, NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import type { IApiClientRepository } from "@/core/repositories/IApiClientRepository";
import type { IssuedApiKey } from "@/core/use-cases/api-client/CreateApiClient";
import { generateApiKey } from "@/core/use-cases/api-client/generate-api-key";
import { err, ok, type Result } from "@/shared-kernel/result";

export class RotateApiClientKey {
  constructor(private readonly repo: IApiClientRepository) {}

  async execute(id: string): Promise<Result<IssuedApiKey, DomainError>> {
    const client = await this.repo.findById(id);
    if (!client) return err(new NotFoundError("API client tidak ditemukan"));

    // Dua alasan menolak, satu pemeriksaan:
    // - dicabut: rotasi tidak boleh jadi jalan pintas membatalkan pencabutan;
    // - nonaktif/kedaluwarsa: `withNewKey()` tidak menyentuh `expiresAt`, jadi key
    //   baru akan langsung ditolak middleware. Menerbitkan key mati diam-diam lebih
    //   buruk daripada menolak dengan jelas.
    if (!client.isUsable()) {
      return err(
        new ConflictError(
          client.isRevoked
            ? "Client sudah dicabut; terbitkan client baru alih-alih memutar key-nya."
            : "Client tidak aktif atau sudah kedaluwarsa; key baru akan langsung ditolak. Perbarui masa berlakunya atau terbitkan client baru.",
        ),
      );
    }

    // Rotasi bersifat memutus: key lama berhenti berlaku begitu baris tersimpan.
    // Tidak ada masa tumpang tindih — konsumen harus memasang key baru saat itu juga.
    const { key, keyHash, keyPrefix } = generateApiKey();
    const saved = await this.repo.save(client.withNewKey({ keyHash, keyPrefix }));
    return ok({ client: saved.toJSON(), key });
  }
}
