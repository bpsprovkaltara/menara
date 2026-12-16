"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { FormSheet } from "@/presentation/components/ui/form-sheet";
import { PegawaiEditForm } from "./pegawai-edit-form";
import type {
  PegawaiFormOptions,
  PegawaiFormValues,
} from "./pegawai-form-shared";

export function PegawaiDetailActions({
  pegawaiId,
  namaLengkap,
  initialValues,
  options,
}: {
  pegawaiId: string;
  namaLengkap: string;
  initialValues: PegawaiFormValues;
  options: PegawaiFormOptions;
}) {
  const [open, setOpen] = useState(false);

  return (
    <FormSheet
      open={open}
      onOpenChange={setOpen}
      title={`Edit ${namaLengkap}`}
      description="Perbarui data pegawai melalui langkah-langkah berikut."
      trigger={
        <Button
          type="button"
          variant="outline"
          size="sm"
          iconLeft={<Pencil className="h-4 w-4" />}
        >
          Edit
        </Button>
      }
    >
      {open ? (
        <PegawaiEditForm
          pegawaiId={pegawaiId}
          initialValues={initialValues}
          options={options}
          variant="sheet"
          onSuccess={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        />
      ) : null}
    </FormSheet>
  );
}
