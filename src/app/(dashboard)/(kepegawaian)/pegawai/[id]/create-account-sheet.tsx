"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { FormSheet } from "@/presentation/components/ui/form-sheet";
import { FormField } from "@/presentation/components/forms/FormField";
import { Checkbox, TextInput } from "@/presentation/components/forms/inputs";
import { createPegawaiAccountAction } from "./account-actions";

export function CreateAccountSheet({
  pegawaiId,
  defaultName,
  defaultEmail,
  roleOptions,
}: {
  pegawaiId: string;
  defaultName: string;
  defaultEmail: string;
  roleOptions: { value: string; label: string }[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-content-secondary">
        Pegawai ini belum memiliki akun login.
      </p>
      <FormSheet
        open={open}
        onOpenChange={setOpen}
        title="Buat Akun Login"
        description={`Buat akun akses aplikasi untuk ${defaultName}.`}
        trigger={
          <Button
            type="button"
            size="sm"
            iconLeft={<UserPlus className="h-4 w-4" />}
          >
            Buat Akun
          </Button>
        }
      >
        <form action={createPegawaiAccountAction} className="space-y-4">
          <input type="hidden" name="pegawaiId" value={pegawaiId} />
          <FormField label="Nama Akun" required>
            <TextInput name="name" defaultValue={defaultName} required />
          </FormField>
          <FormField label="Email Login" required>
            <TextInput
              name="email"
              type="email"
              defaultValue={defaultEmail}
              required
            />
          </FormField>
          <FormField label="Password Awal" hint="Minimal 8 karakter" required>
            <TextInput name="password" type="password" minLength={8} required />
          </FormField>
          <FormField label="Role">
            <div className="flex flex-wrap gap-3">
              {roleOptions.map((role) => (
                <Checkbox
                  key={role.value}
                  name="roles"
                  value={role.value}
                  label={role.label}
                  defaultChecked={role.value === "PEGAWAI"}
                />
              ))}
            </div>
          </FormField>
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit">Buat Akun</Button>
          </div>
        </form>
      </FormSheet>
    </div>
  );
}
