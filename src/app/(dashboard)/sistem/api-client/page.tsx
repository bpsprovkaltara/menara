import { PageHeader } from "@bpsprovkaltara/design-system";
import { AppRole } from "@/generated/prisma/client";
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
export default async function ApiClientPage() {
  await requirePageRole([AppRole.SUPER_ADMIN]);

  const clients: ApiClientRow[] = unwrap(
    await resolveListApiClientsUseCase().execute()
  ).map((c) => ({
    ...c,
    expiresAt: c.expiresAt ? c.expiresAt.toISOString() : null,
    revokedAt: c.revokedAt ? c.revokedAt.toISOString() : null,
    lastUsedAt: c.lastUsedAt ? c.lastUsedAt.toISOString() : null,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        titleClassName="font-display"
        title="API Client"
        description="Terbitkan, putar, dan cabut API key untuk aplikasi klien eksternal seperti Suaraku."
      />
      <ApiClientManager clients={clients} scopeOptions={[...API_SCOPES]} />
    </div>
  );
}
