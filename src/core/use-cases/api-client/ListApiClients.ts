import type { ApiClientJSON } from "@/core/entities/ApiClient";
import type { DomainError } from "@/core/errors/domain-error";
import type { IApiClientRepository } from "@/core/repositories/IApiClientRepository";
import { ok, type Result } from "@/shared-kernel/result";

export class ListApiClients {
  constructor(private readonly repo: IApiClientRepository) {}

  async execute(): Promise<Result<ApiClientJSON[], DomainError>> {
    const clients = await this.repo.list();
    return ok(clients.map((client) => client.toJSON()));
  }
}
