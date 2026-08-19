import { redirect } from "next/navigation";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
import { resolveEnsurePeriodePerencanaanUseCase } from "@/application/composition/periode-perencanaan";
import { unwrap } from "@/interface-adapters/http/unwrap";

/**
 * `/perencanaan/rencana` bukan lagi halaman sendiri — hanya menjamin periode
 * aktif ada (auto-generate lazy, tidak ada cron di repo ini) lalu redirect
 * ke halaman detailnya. Lihat `[periodeId]/page.tsx` untuk halaman
 * sesungguhnya.
 */
export default async function RencanaPenugasanRedirectPage() {
  await requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN, AppRole.KEPALA]);

  const { active } = unwrap(await resolveEnsurePeriodePerencanaanUseCase().execute());

  redirect(`/perencanaan/rencana/${active.id}`);
}
