import type { ApiClientJSON } from "@/core/entities/ApiClient";
import { ConflictError, ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import type { IApiClientRepository } from "@/core/repositories/IApiClientRepository";
import { generateApiKey } from "@/core/use-cases/api-client/generate-api-key";
import { err, ok, type Result } from "@/shared-kernel/result";

/**
 * Katalog scope yang boleh diberikan. Daftar tertutup: scope adalah kontrak
 * dengan endpoint, jadi typo tidak boleh diam-diam menjadi izin baru.
 */
export const API_SCOPES = ["pegawai:read"] as const;
export type ApiScope = (typeof API_SCOPES)[number];

/** Key plaintext hanya ada di objek ini, satu kali, lalu hilang. */
export type IssuedApiKey = { client: ApiClientJSON; key: string };

export type CreateApiClientInput = {
  name: string;
  description: string | null;
  scopes: string[];
  expiresAt: Date | null;
  createdById: string | null;
};

export class CreateApiClient {
  constructor(private readonly repo: IApiClientRepository) {}

  async execute(input: CreateApiClientInput): Promise<Result<IssuedApiKey, DomainError>> {
    const nama = input.name.trim();
    if (nama.length === 0) return err(new ValidationError("Nama client wajib diisi"));

    const tidakDikenal = input.scopes.filter(
      (scope) => !(API_SCOPES as readonly string[]).includes(scope),
    );
    if (tidakDikenal.length > 0) {
      return err(new ValidationError(`Scope tidak dikenal: ${tidakDikenal.join(", ")}`));
    }
    if (input.scopes.length === 0) {
      return err(new ValidationError("Client harus memiliki minimal satu scope"));
    }

    const bentrok = await this.repo.findByName(nama);
    if (bentrok) return err(new ConflictError(`Client "${nama}" sudah terdaftar`));

    const { key, keyHash, keyPrefix } = generateApiKey();
    const client = await this.repo.create({
      name: nama,
      description: input.description,
      keyHash,
      keyPrefix,
      scopes: [...new Set(input.scopes)],
      expiresAt: input.expiresAt,
      createdById: input.createdById,
    });

    return ok({ client: client.toJSON(), key });
  }
}
