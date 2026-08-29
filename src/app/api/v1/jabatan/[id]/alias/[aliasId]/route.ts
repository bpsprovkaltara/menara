/**
 * Modul: API: /api/v1/jabatan/[id]/alias/[aliasId]
 * Tanggung jawab: Hapus satu ejaan alternatif.
 */

import { requireWrite } from "@/shared/lib/authz";
import { resolveHapusAliasJabatanUseCase } from "@/application/composition/jabatan";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { noContent } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ aliasId: string }> }
) {
  return withErrorMapping(async () => {
    await requireWrite();
    const { aliasId } = await params;
    unwrap(await resolveHapusAliasJabatanUseCase().execute(aliasId));
    return noContent();
  });
}
