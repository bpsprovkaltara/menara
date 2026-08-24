import { redirect } from "next/navigation";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
import { resolveEnsurePeriodePerencanaanUseCase } from "@/application/composition/periode-perencanaan";
import { unwrap } from "@/interface-adapters/http/unwrap";

/**
 * Halaman ini dulunya menampilkan daftar periode (StatCard + tabel). Daftar itu
 * langkah perantara yang tak perlu — 90% kunjungan hanya ingin periode aktif.
 * Sekarang `/perencanaan/rencana` menyelesaikan periode aktif lalu redirect ke
 * halaman detail-nya; switching periode ditangani tab di detail. Pola yang sama
 * dengan `/perencanaan/formasi` → peta jabatan (lihat breadcrumb-config).
 */
export default async function RencanaPeriodeIndexPage() {
  await requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN, AppRole.KEPALA]);
  const { active } = unwrap(await resolveEnsurePeriodePerencanaanUseCase().execute());
  redirect(`/perencanaan/rencana/${active.id}`);
}
