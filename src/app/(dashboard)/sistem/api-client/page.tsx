import { AppRole } from "@/generated/prisma/enums";
import type { ApiClientListFilter } from "@/core/repositories/IApiClientRepository";
import { requirePageRole } from "@/shared/lib/authz";
import { resolveListApiClientsUseCase } from "@/application/composition/api-client";
import { API_SCOPES } from "@/core/use-cases/api-client/CreateApiClient";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { ApiClientManager, type ApiClientRow } from "./api-client-manager";

/**
 * Penerbitan, rotasi, dan pencabutan API key aplikasi klien (SUPER_ADMIN).
 * `Date` diserialize ke string ISO di sini karena `ApiClientManager` juga
 * menerima payload yang sama dari `fetch()` (di mana `Date` sudah menjadi
 * string lewat `JSON.stringify`) — satu bentuk untuk kedua sumber data.
 */
export default async function ApiClientPage({
  searchParams,
}: {
  searchParams?: Promise<{ q?: string; status?: string }>;
}) {
  await requirePageRole([AppRole.SUPER_ADMIN]);

  const sp = searchParams ? await searchParams : {};
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const statusParam =
    sp.status === "aktif" || sp.status === "dicabut" ? sp.status : "";

  const filter: ApiClientListFilter = {};
  if (q) filter.q = q;
  if (statusParam === "aktif") filter.status = "AKTIF";
  if (statusParam === "dicabut") filter.status = "DICABUT";

  const hasFilter = Object.keys(filter).length > 0;
  const clients: ApiClientRow[] = unwrap(
    await resolveListApiClientsUseCase().execute(hasFilter ? filter : undefined)
  ).map((c) => ({
    ...c,
    expiresAt: c.expiresAt ? c.expiresAt.toISOString() : null,
    revokedAt: c.revokedAt ? c.revokedAt.toISOString() : null,
    lastUsedAt: c.lastUsedAt ? c.lastUsedAt.toISOString() : null,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  }));

  return (
    <div className="space-y-4">
      <h1 className="sr-only">API Client</h1>
      <ApiClientManager
        key={`${q}|${statusParam}`}
        clients={clients}
        scopeOptions={[...API_SCOPES]}
        initialFilter={{ q, status: statusParam }}
      />
    </div>
  );
}
