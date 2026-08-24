import { createHash } from "node:crypto";
import { NextRequest } from "next/server";
import { prisma } from "@/infrastructure/database/prisma/client";
import {
  AuthenticationError,
  AuthorizationError,
} from "@/core/errors/domain-error";
import { toDomain } from "@/infrastructure/database/repositories/PrismaApiClientRepository";

export type AuthenticatedApiClient = {
  id: string;
  name: string;
  scopes: string[];
};

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

/**
 * Autentikasi aplikasi konsumen via `Authorization: Bearer <api-key>`.
 * Key dicocokkan dengan SHA-256 hash di tabel `api_clients`.
 *
 * Mengembalikan client bila valid; melempar `DomainError` terketik bila tidak
 * (ditangkap `withErrorMapping` → envelope `{ error, code }` seragam).
 */
export async function requireApiClient(
  req: NextRequest,
  scope: string
): Promise<AuthenticatedApiClient> {
  const authorization = req.headers.get("Authorization");
  const key = authorization?.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length).trim()
    : null;

  if (!key) {
    throw new AuthenticationError(
      "Unauthorized: header Authorization Bearer wajib diisi"
    );
  }

  const row = await prisma.apiClient.findUnique({
    where: { keyHash: hashApiKey(key) },
  });

  // Satu pesan untuk semua kegagalan pencocokan: tidak ada, dicabut, atau
  // kedaluwarsa tidak boleh dapat dibedakan oleh pemanggil.
  const client = row ? toDomain(row) : null;
  if (!client || !client.isUsable()) {
    throw new AuthenticationError("Unauthorized: API key tidak valid");
  }

  if (!client.scopes.includes(scope)) {
    throw new AuthorizationError(
      `Forbidden: scope "${scope}" tidak dimiliki client`
    );
  }

  // Best-effort; jangan gagalkan request hanya karena pencatatan lastUsedAt.
  prisma.apiClient
    .update({ where: { id: client.id }, data: { lastUsedAt: new Date() } })
    .catch(() => {});

  return { id: client.id, name: client.name, scopes: client.scopes };
}
