"use client";

import { useRouter } from "next/navigation";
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
import {
  ListToolbar,
  type ListToolbarActiveFilter,
} from "@/presentation/components/patterns/list-toolbar";
import { Checkbox, SelectInput } from "@/presentation/components/forms/inputs";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import {
  updatePegawaiAccountRolesAction,
  resetPegawaiAccountPasswordAction,
} from "@/app/(dashboard)/(kepegawaian)/pegawai/[id]/account-actions";
import { AccountStatusButton } from "@/app/(dashboard)/(kepegawaian)/pegawai/[id]/account-status-button";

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

        <div className="space-y-3 border-t border-border pt-4">
          <p className="text-sm font-semibold text-foreground">Status akun</p>
          <p className="text-xs text-muted-foreground">
            Akun saat ini {u.isActive ? "aktif" : "nonaktif"}.
          </p>
          <AccountStatusButton
            pegawaiId={pegawaiId}
            userId={u.id}
            isActive={u.isActive}
            nama={u.name}
            size="sm"
          />
        </div>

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
  initialFilter = { q: "", role: "", status: "" },
}: {
  users: ManagedUser[];
  roleOptions: RoleOption[];
  initialFilter?: { q: string; role: string; status: string };
}) {
  const router = useRouter();

  function navigate(next: { q?: string; role?: string; status?: string }, opts?: { replace?: boolean }) {
    const merged = { ...initialFilter, ...next };
    const params = new URLSearchParams();
    if (merged.q.trim()) params.set("q", merged.q.trim());
    if (merged.role) params.set("role", merged.role);
    if (merged.status) params.set("status", merged.status);
    const qs = params.toString();
    const href = qs ? `/sistem/pengguna?${qs}` : "/sistem/pengguna";
    if (opts?.replace) router.replace(href);
    else router.push(href);
  }

  const activeFilters: ListToolbarActiveFilter[] = [];
  if (initialFilter.role) {
    const label =
      roleOptions.find((o) => o.value === initialFilter.role)?.label ??
      initialFilter.role;
    activeFilters.push({
      key: "role",
      label: `Peran: ${label}`,
      onRemove: () => navigate({ role: "" }),
    });
  }
  if (initialFilter.status) {
    activeFilters.push({
      key: "status",
      label: `Status: ${initialFilter.status === "aktif" ? "Aktif" : "Nonaktif"}`,
      onRemove: () => navigate({ status: "" }),
    });
  }
  const hasAnyFilter = Boolean(
    initialFilter.q || initialFilter.role || initialFilter.status
  );

  return (
    <div className="space-y-4">
      <ListToolbar
        // Tanpa q di key: kotak cari (live) mengikuti URL sendiri; remount membuang fokus.
        key={`${initialFilter.role}|${initialFilter.status}`}
        summary={`${users.length} pengguna · ${users.filter((u) => u.isActive).length} aktif`}
        search={{
          label: "Cari nama atau email pengguna",
          placeholder: "Cari nama atau email…",
          defaultValue: initialFilter.q,
          live: true,
          onSubmit: (value, { live }) => navigate({ q: value }, { replace: live }),
        }}
        filters={
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="filter-user-role">Peran</Label>
              <SelectInput
                id="filter-user-role"
                value={initialFilter.role}
                onChange={(e) => navigate({ role: e.target.value })}
              >
                <option value="">Semua peran</option>
                {roleOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </SelectInput>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="filter-user-status">Status</Label>
              <SelectInput
                id="filter-user-status"
                value={initialFilter.status}
                onChange={(e) => navigate({ status: e.target.value })}
              >
                <option value="">Semua status</option>
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
              </SelectInput>
            </div>
          </div>
        }
        activeFilters={activeFilters}
        onReset={
          hasAnyFilter
            ? () => navigate({ q: "", role: "", status: "" })
            : undefined
        }
      />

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
            {users.length === 0 && (
              <TableEmpty
                colSpan={4}
                title={
                  hasAnyFilter
                    ? "Tidak ada pengguna yang cocok."
                    : "Belum ada akun pengguna."
                }
              />
            )}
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
    </div>
  );
}
