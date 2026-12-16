import type { ApiClient } from "@/core/entities/ApiClient";

export type ApiClientCreateInput = {
  name: string;
  description: string | null;
  keyHash: string;
  keyPrefix: string;
  scopes: string[];
  expiresAt: Date | null;
  createdById: string | null;
};

export type ApiClientListFilter = {
  q?: string;
  status?: "AKTIF" | "DICABUT";
};

export interface IApiClientRepository {
  list(filter?: ApiClientListFilter): Promise<ApiClient[]>;
  findById(id: string): Promise<ApiClient | null>;
  findByName(name: string): Promise<ApiClient | null>;
  findByKeyHash(keyHash: string): Promise<ApiClient | null>;
  create(input: ApiClientCreateInput): Promise<ApiClient>;
  save(client: ApiClient): Promise<ApiClient>;
  touchLastUsed(id: string, at: Date): Promise<void>;
}
