import { ApiClient } from "@/core/entities/ApiClient";
import type {
  ApiClientCreateInput,
  ApiClientListFilter,
  IApiClientRepository,
} from "@/core/repositories/IApiClientRepository";
import type { ApiClient as ApiClientRow, PrismaClient } from "@/generated/prisma/client";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";

/**
 * Satu-satunya pemetaan row Prisma → entity `ApiClient`. Dipakai repository
 * ini dan `api-client.middleware.ts` agar tidak ada dua pemetaan yang bisa
 * berbeda (mis. lupa menyertakan field baru di salah satu tempat).
 */
export function toDomain(row: ApiClientRow): ApiClient {
  return ApiClient.create({
    id: row.id,
    name: row.name,
    description: row.description,
    keyHash: row.keyHash,
    keyPrefix: row.keyPrefix,
    scopes: row.scopes,
    isActive: row.isActive,
    expiresAt: row.expiresAt,
    revokedAt: row.revokedAt,
    createdById: row.createdById,
    lastUsedAt: row.lastUsedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

export class PrismaApiClientRepository implements IApiClientRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async list(filter?: ApiClientListFilter): Promise<ApiClient[]> {
    const q = filter?.q?.trim();
    const rows = await this.prisma.apiClient.findMany({
      where: {
        ...(filter?.status === "AKTIF"
          ? { revokedAt: null, isActive: true }
          : filter?.status === "DICABUT"
            ? { revokedAt: { not: null } }
            : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { description: { contains: q, mode: "insensitive" } },
                { keyPrefix: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: [{ revokedAt: "asc" }, { name: "asc" }],
    });
    return rows.map(toDomain);
  }

  async findById(id: string): Promise<ApiClient | null> {
    const row = await this.prisma.apiClient.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async findByName(name: string): Promise<ApiClient | null> {
    const row = await this.prisma.apiClient.findUnique({ where: { name } });
    return row ? toDomain(row) : null;
  }

  async findByKeyHash(keyHash: string): Promise<ApiClient | null> {
    const row = await this.prisma.apiClient.findUnique({ where: { keyHash } });
    return row ? toDomain(row) : null;
  }

  // Pre-check `findByName` di use case adalah jalur utama; pembungkus ini jaring
  // kedua agar balapan pada `name`/`key_hash` unik menjadi ConflictError, bukan 500.
  async create(input: ApiClientCreateInput): Promise<ApiClient> {
    return withPrismaErrorMapping(async () =>
      toDomain(await this.prisma.apiClient.create({ data: input })),
    );
  }

  async save(client: ApiClient): Promise<ApiClient> {
    const json = client.toJSON();
    // keyHash tidak ada di toJSON(); ambil dari entity lewat getter khusus persistensi.
    return withPrismaErrorMapping(async () =>
      toDomain(
        await this.prisma.apiClient.update({
          where: { id: json.id },
          data: {
            description: json.description,
            keyHash: client.keyHashForPersistence,
            keyPrefix: json.keyPrefix,
            scopes: json.scopes,
            isActive: json.isActive,
            expiresAt: json.expiresAt,
            revokedAt: json.revokedAt,
            lastUsedAt: json.lastUsedAt,
          },
        }),
      ),
    );
  }

  async touchLastUsed(id: string, at: Date): Promise<void> {
    await withPrismaErrorMapping(() =>
      this.prisma.apiClient.update({ where: { id }, data: { lastUsedAt: at } }),
    );
  }
}
