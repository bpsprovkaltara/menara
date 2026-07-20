import { prisma } from "@/infrastructure/database/prisma/client";
import { AppRole } from "@/generated/prisma/client";
import { requirePageRole } from "@/shared/lib/authz";
import { APP_ROLE_LABELS } from "@/shared/lib/roles";
import { PageHeader } from "@bpsprovkaltara/design-system";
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

  const rows = await prisma.user.findMany({
    where: { deletedAt: null },
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    include: { roles: { select: { role: true } } },
  });

  const users: ManagedUser[] = rows.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    isActive: u.isActive,
    roles: u.roles.map((r) => r.role),
    pegawaiId: u.pegawaiId,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
          titleClassName="font-display"
        title="Kelola Pengguna"
        description="Peran, status akun, dan reset password seluruh pengguna."
      />
      <UserManagement users={users} roleOptions={ROLE_OPTIONS} />
    </div>
  );
}
