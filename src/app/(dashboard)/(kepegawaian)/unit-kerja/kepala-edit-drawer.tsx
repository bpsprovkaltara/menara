"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@bpsprovkaltara/design-system";
import { FormDrawer } from "@/components/ui/form-drawer";
import { FormField } from "@/components/forms/FormField";
import { SelectInput } from "@/components/forms/inputs";
import { StatusBanner } from "@/components/forms/StatusBanner";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { useApiSubmit } from "@/components/forms/useApiSubmit";

export type PegawaiPickerOption = { id: string; namaLengkap: string };

function KepalaEditForm({
  unitKerjaId,
  currentKepalaId,
  pegawaiOptions,
  onDone,
}: {
  unitKerjaId: string;
  currentKepalaId: string | null;
  pegawaiOptions: PegawaiPickerOption[];
  onDone: () => void;
}) {
  const [kepalaId, setKepalaId] = useState(currentKepalaId ?? "");
  const { submit, status, error } = useApiSubmit<{ kepalaId: string | null }>({
    url: `/api/v1/unit-kerja/${unitKerjaId}`,
    method: "PATCH",
    refresh: true,
    onSuccess: onDone,
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit({ kepalaId: kepalaId || null });
      }}
      className="space-y-6"
    >
      <StatusBanner status={status} error={error} />
      <FormField
        label="Kepala Satker"
        hint="Menetapkan pegawai di sini membuka akses fitur KEPALA (approval usulan, scope unit) untuk unit ini beserta turunannya. Kosongkan untuk mencabut."
      >
        <SelectInput
          value={kepalaId}
          onChange={(e) => setKepalaId(e.target.value)}
        >
          <option value="">— Belum ditetapkan —</option>
          {pegawaiOptions.map((p) => (
            <option key={p.id} value={p.id}>
              {p.namaLengkap}
            </option>
          ))}
        </SelectInput>
      </FormField>
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <SubmitButton isSubmitting={status === "loading"}>Simpan</SubmitButton>
      </div>
    </form>
  );
}

/** Drawer-hosted single-field editor untuk `UnitKerja.kepalaId`. */
export function KepalaEditDrawer({
  unitKerjaId,
  unitKerjaName,
  currentKepalaId,
  pegawaiOptions,
}: {
  unitKerjaId: string;
  unitKerjaName: string;
  currentKepalaId: string | null;
  pegawaiOptions: PegawaiPickerOption[];
}) {
  return (
    <FormDrawer
      trigger={
        <Button
          variant="outline"
          size="sm"
          iconLeft={<Pencil className="h-3.5 w-3.5" />}
        >
          Kepala
        </Button>
      }
      title={`Tetapkan Kepala — ${unitKerjaName}`}
      description="Sumber kebenaran scope KEPALA. Kosong berarti belum ada kepala yang bisa masuk sebagai KEPALA untuk unit ini."
    >
      {(close) => (
        <KepalaEditForm
          unitKerjaId={unitKerjaId}
          currentKepalaId={currentKepalaId}
          pegawaiOptions={pegawaiOptions}
          onDone={close}
        />
      )}
    </FormDrawer>
  );
}
