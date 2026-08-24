import type { ApiClientJSON } from "@/core/entities/ApiClient";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import type { IApiClientRepository } from "@/core/repositories/IApiClientRepository";
import { err, ok, type Result } from "@/shared-kernel/result";

export class RevokeApiClient {
  constructor(private readonly repo: IApiClientRepository) {}

  async execute(id: string): Promise<Result<ApiClientJSON, DomainError>> {
    const client = await this.repo.findById(id);
    if (!client) return err(new NotFoundError("API client tidak ditemukan"));

    // Idempoten: mencabut yang sudah dicabut bukan error, hasilnya sama.
    const saved = await this.repo.save(client.revoke());
    return ok(saved.toJSON());
  }
}
