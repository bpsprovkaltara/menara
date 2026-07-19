"use client";

import { useState } from "react";
import { cn } from "@bpsprovkaltara/design-system";
import {
  togglePegawaiAccountStatusAction,
  updatePegawaiAccountRolesAction,
  resetPegawaiAccountPasswordAction,
} from "@/app/(dashboard)/pegawai/[id]/account-actions";

export type ManagedUser = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  roles: string[];
  pegawaiId: string | null;
};

type RoleOption = { value: string; label: string };

export function UserManagement({
  users,
  roleOptions,
}: {
  users: ManagedUser[];
  roleOptions: RoleOption[];
}) {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <div className="divide-y divide-border rounded-xl border border-border bg-card">
      {users.length === 0 ? (
        <p className="p-6 text-sm text-muted-foreground">
          Belum ada akun pengguna.
        </p>
      ) : (
        users.map((u) => {
          const open = openId === u.id;
          const manageable = u.pegawaiId != null;
          return (
            <div key={u.id} className="p-4">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {u.name}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {u.email}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <div className="hidden flex-wrap justify-end gap-1 sm:flex">
                    {u.roles.length === 0 ? (
                      <span className="text-xs text-muted-foreground">—</span>
                    ) : (
                      u.roles.map((r) => (
                        <span
                          key={r}
                          className="inline-flex items-center rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-medium text-blue-700"
                        >
                          {roleOptions.find((o) => o.value === r)?.label ?? r}
                        </span>
                      ))
                    )}
                  </div>
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium",
                      u.isActive
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-gray-100 text-gray-600"
                    )}
                  >
                    {u.isActive ? "Aktif" : "Nonaktif"}
                  </span>
                  {manageable ? (
                    <button
                      type="button"
                      onClick={() => setOpenId(open ? null : u.id)}
                      className="rounded-lg border border-border px-3 py-1 text-xs font-medium text-foreground hover:bg-muted"
                    >
                      {open ? "Tutup" : "Kelola"}
                    </button>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      Tanpa data pegawai
                    </span>
                  )}
                </div>
              </div>

              {open && manageable && (
                <div className="mt-4 grid gap-4 rounded-lg bg-muted/40 p-4 sm:grid-cols-3">
                  {/* Peran */}
                  <form
                    action={updatePegawaiAccountRolesAction}
                    className="space-y-2"
                  >
                    <input type="hidden" name="userId" value={u.id} />
                    <input
                      type="hidden"
                      name="pegawaiId"
                      value={u.pegawaiId ?? ""}
                    />
                    <p className="text-xs font-semibold text-foreground">Peran</p>
                    <div className="space-y-1">
                      {roleOptions.map((o) => (
                        <label
                          key={o.value}
                          className="flex items-center gap-2 text-xs text-foreground"
                        >
                          <input
                            type="checkbox"
                            name="roles"
                            value={o.value}
                            defaultChecked={u.roles.includes(o.value)}
                          />
                          {o.label}
                        </label>
                      ))}
                    </div>
                    <button
                      type="submit"
                      className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                    >
                      Simpan peran
                    </button>
                  </form>

                  {/* Status akun */}
                  <form
                    action={togglePegawaiAccountStatusAction}
                    className="space-y-2"
                  >
                    <input type="hidden" name="userId" value={u.id} />
                    <input
                      type="hidden"
                      name="pegawaiId"
                      value={u.pegawaiId ?? ""}
                    />
                    <input
                      type="hidden"
                      name="isActive"
                      value={u.isActive ? "false" : "true"}
                    />
                    <p className="text-xs font-semibold text-foreground">
                      Status akun
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Akun saat ini {u.isActive ? "aktif" : "nonaktif"}.
                    </p>
                    <button
                      type="submit"
                      className={cn(
                        "rounded-lg px-3 py-1.5 text-xs font-medium",
                        u.isActive
                          ? "bg-red-100 text-red-700 hover:bg-red-200"
                          : "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                      )}
                    >
                      {u.isActive ? "Nonaktifkan" : "Aktifkan"}
                    </button>
                  </form>

                  {/* Reset password */}
                  <form
                    action={resetPegawaiAccountPasswordAction}
                    className="space-y-2"
                  >
                    <input type="hidden" name="userId" value={u.id} />
                    <input
                      type="hidden"
                      name="pegawaiId"
                      value={u.pegawaiId ?? ""}
                    />
                    <p className="text-xs font-semibold text-foreground">
                      Reset password
                    </p>
                    <input
                      type="password"
                      name="password"
                      minLength={8}
                      required
                      placeholder="Password baru (min 8)"
                      className="w-full rounded-lg border border-border px-2 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
                    >
                      Reset
                    </button>
                  </form>
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
