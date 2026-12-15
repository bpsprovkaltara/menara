"use client";

import { Button } from "@/presentation/components/ui/button";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import { FormSheet } from "@/presentation/components/ui/form-sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import { TableEmpty } from "@/presentation/components/ui/table-empty";
import { DataTableCard } from "@/presentation/components/patterns/data-table-card";
import { Checkbox } from "@/presentation/components/forms/inputs";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import {
  togglePegawaiAccountStatusAction,
  updatePegawaiAccountRolesAction,
  resetPegawaiAccountPasswordAction,
} from "@/app/(dashboard)/(kepegawaian)/pegawai/[id]/account-actions";

export type ManagedUser = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  roles: string[];
  pegawaiId: string | null;
};

type RoleOption = { value: string; label: string };

/** Drawer kanan: peran, status akun, dan reset password satu pengguna (tiga server action terpisah). */
function KelolaPenggunaSheet({ user: u, roleOptions }: { user: ManagedUser; roleOptions: RoleOption[] }) {
  const pegawaiId = u.pegawaiId ?? "";
  return (
    <FormSheet
      title={`Kelola ${u.name}`}
      description={u.email}
      trigger={
        <Button type="button" size="sm" variant="outline">
          Kelola
        </Button>
      }
      footer={(close) => (
        <Button type="button" variant="outline" onClick={close}>
          Tutup
        </Button>
      )}
    >
      <div className="space-y-6">
        <form action={updatePegawaiAccountRolesAction} className="space-y-3">
          <input type="hidden" name="userId" value={u.id} />
          <input type="hidden" name="pegawaiId" value={pegawaiId} />
          <p className="text-sm font-semibold text-foreground">Peran</p>
          <div className="space-y-1">
            {roleOptions.map((o) => (
              <div key={o.value}>
                <Checkbox
                  name="roles"
                  value={o.value}
                  label={o.label}
                  defaultChecked={u.roles.includes(o.value)}
                />
              </div>
            ))}
          </div>
          <Button type="submit" size="sm">
            Simpan peran
          </Button>
        </form>

        <form
          action={togglePegawaiAccountStatusAction}
          className="space-y-3 border-t border-border pt-4"
        >
          <input type="hidden" name="userId" value={u.id} />
          <input type="hidden" name="pegawaiId" value={pegawaiId} />
          <input type="hidden" name="isActive" value={u.isActive ? "false" : "true"} />
          <p className="text-sm font-semibold text-foreground">Status akun</p>
          <p className="text-xs text-muted-foreground">
            Akun saat ini {u.isActive ? "aktif" : "nonaktif"}.
          </p>
          <Button type="submit" size="sm" variant={u.isActive ? "destructive" : "outline"}>
            {u.isActive ? "Nonaktifkan" : "Aktifkan"}
          </Button>
        </form>

        <form
          action={resetPegawaiAccountPasswordAction}
          className="space-y-3 border-t border-border pt-4"
        >
          <input type="hidden" name="userId" value={u.id} />
          <input type="hidden" name="pegawaiId" value={pegawaiId} />
          <p className="text-sm font-semibold text-foreground">Reset password</p>
          <div className="space-y-1.5">
            <Label htmlFor={`pw-${u.id}`}>Password baru</Label>
            <Input
              id={`pw-${u.id}`}
              type="password"
              name="password"
              minLength={8}
              required
              placeholder="Min 8 karakter"
            />
          </div>
          <Button type="submit" size="sm" variant="outline">
            Reset
          </Button>
        </form>
      </div>
    </FormSheet>
  );
}

export function UserManagement({
  users,
  roleOptions,
}: {
  users: ManagedUser[];
  roleOptions: RoleOption[];
}) {
  return (
    <DataTableCard>
      <Table className="table-polished">
        <TableHeader>
          <TableRow>
            <TableHead>Pengguna</TableHead>
            <TableHead>Peran</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Aksi</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.length === 0 && <TableEmpty colSpan={4} title="Belum ada akun pengguna." />}
          {users.map((u) => (
            <TableRow key={u.id}>
              <TableCell>
                <p className="font-medium text-foreground">{u.name}</p>
                <p className="text-xs text-muted-foreground">{u.email}</p>
              </TableCell>
              <TableCell>
                {u.roles.length === 0 ? (
                  <span className="text-xs text-muted-foreground">—</span>
                ) : (
                  <div className="flex flex-wrap gap-1">
                    {u.roles.map((r) => (
                      <StatusBadge key={r} variant="revised" className="text-[11px]">
                        {roleOptions.find((o) => o.value === r)?.label ?? r}
                      </StatusBadge>
                    ))}
                  </div>
                )}
              </TableCell>
              <TableCell>
                <StatusBadge variant={u.isActive ? "approved" : "draft"} className="text-[11px]">
                  {u.isActive ? "Aktif" : "Nonaktif"}
                </StatusBadge>
              </TableCell>
              <TableCell className="text-right">
                {u.pegawaiId != null ? (
                  <KelolaPenggunaSheet user={u} roleOptions={roleOptions} />
                ) : (
                  <span className="text-xs text-muted-foreground">Tanpa data pegawai</span>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </DataTableCard>
  );
}
