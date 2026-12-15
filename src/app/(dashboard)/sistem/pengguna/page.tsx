import { AppRole } from "@/generated/prisma/enums";
import { requirePageRole } from "@/shared/lib/authz";
import { resolveListPenggunaUseCase } from "@/application/composition/sistem";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { APP_ROLE_LABELS } from "@/shared/lib/roles";
import { ListToolbar } from "@/presentation/components/patterns/list-toolbar";
import { UserManagement, type ManagedUser } from "./user-management";

const ROLE_OPTIONS = [
  AppRole.SUPER_ADMIN,
  AppRole.ADMIN,
  AppRole.KEPALA,
  AppRole.PEGAWAI,
].map((value) => ({ value, label: APP_ROLE_LABELS[value] }));

/**
 * Manajemen akun terpusat (SUPER_ADMIN). Peran, status aktif, dan reset
 * password dikelola inline via server action bersama di
 * `pegawai/[id]/account-actions.ts` — logika tidak diduplikasi. Pembuatan akun
 * baru tetap di halaman detail pegawai (butuh memilih pegawai sumber).
 */
export default async function KelolaPenggunaPage() {
  await requirePageRole([AppRole.SUPER_ADMIN]);

  const users: ManagedUser[] = unwrap(await resolveListPenggunaUseCase().execute());

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Kelola Pengguna</h1>
      <ListToolbar
        summary={`${users.length} pengguna · ${users.filter((u) => u.isActive).length} aktif`}
      />
      <UserManagement users={users} roleOptions={ROLE_OPTIONS} />
    </div>
  );
}
