import { AppRole } from "@/generated/prisma/enums";
import type { PenggunaFilter } from "@/core/repositories/ISistemPageQuery";
import { requirePageRole } from "@/shared/lib/authz";
import { resolveListPenggunaUseCase } from "@/application/composition/sistem";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { APP_ROLE_LABELS } from "@/shared/lib/roles";
import { UserManagement, type ManagedUser } from "./user-management";

const ROLE_OPTIONS = [
  AppRole.SUPER_ADMIN,
  AppRole.ADMIN,
  AppRole.KEPALA,
  AppRole.PEGAWAI,
].map((value) => ({ value, label: APP_ROLE_LABELS[value] }));

const VALID_ROLES = new Set<string>(Object.values(AppRole));

/**
 * Manajemen akun terpusat (SUPER_ADMIN). Peran, status aktif, dan reset
 * password dikelola inline via server action bersama di
 * `pegawai/[id]/account-actions.ts` — logika tidak diduplikasi. Pembuatan akun
 * baru tetap di halaman detail pegawai (butuh memilih pegawai sumber).
 */
export default async function KelolaPenggunaPage({
  searchParams,
}: {
  searchParams?: Promise<{ q?: string; role?: string; status?: string }>;
}) {
  await requirePageRole([AppRole.SUPER_ADMIN]);

  const sp = searchParams ? await searchParams : {};
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const role =
    typeof sp.role === "string" && VALID_ROLES.has(sp.role)
      ? (sp.role as AppRole)
      : undefined;
  const status =
    sp.status === "aktif" || sp.status === "nonaktif" ? sp.status : undefined;

  const filter: PenggunaFilter = {};
  if (q) filter.q = q;
  if (role) filter.role = role;
  if (status === "aktif") filter.isActive = true;
  if (status === "nonaktif") filter.isActive = false;

  const hasFilter = Object.keys(filter).length > 0;
  const users: ManagedUser[] = unwrap(
    await resolveListPenggunaUseCase().execute(hasFilter ? filter : undefined)
  );

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Kelola Pengguna</h1>
      <UserManagement
        users={users}
        roleOptions={ROLE_OPTIONS}
        initialFilter={{ q, role: role ?? "", status: status ?? "" }}
      />
    </div>
  );
}
