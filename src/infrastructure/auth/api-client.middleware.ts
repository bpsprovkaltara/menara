import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/infrastructure/database/prisma/client";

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
 * Mengembalikan client bila valid, atau NextResponse 401/403 bila tidak.
 */
export async function requireApiClient(
  req: NextRequest,
  scope: string
): Promise<AuthenticatedApiClient | NextResponse> {
  const authorization = req.headers.get("Authorization");
  const key = authorization?.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length).trim()
    : null;

  if (!key) {
    return NextResponse.json(
      { error: "Unauthorized: header Authorization Bearer wajib diisi" },
      { status: 401 }
    );
  }

  const client = await prisma.apiClient.findUnique({
    where: { keyHash: hashApiKey(key) },
  });

  if (!client || !client.isActive) {
    return NextResponse.json(
      { error: "Unauthorized: API key tidak valid" },
      { status: 401 }
    );
  }

  if (!client.scopes.includes(scope)) {
    return NextResponse.json(
      { error: `Forbidden: scope "${scope}" tidak dimiliki client` },
      { status: 403 }
    );
  }

  // Best-effort; jangan gagalkan request hanya karena pencatatan lastUsedAt.
  prisma.apiClient
    .update({ where: { id: client.id }, data: { lastUsedAt: new Date() } })
    .catch(() => {});

  return { id: client.id, name: client.name, scopes: client.scopes };
}

export function isApiClientError(
  result: AuthenticatedApiClient | NextResponse
): result is NextResponse {
  return result instanceof NextResponse;
}
