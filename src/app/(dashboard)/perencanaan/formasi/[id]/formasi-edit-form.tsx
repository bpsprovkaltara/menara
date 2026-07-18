"use client";

import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { updateFormasiJabatanSchema } from "@/shared/validations/formasi-jabatan.validation";
import { JENIS_JABATAN_LABELS } from "@/shared/constants";
import { JenisJabatan } from "@/generated/prisma/enums";
import { Pencil } from "lucide-react";
import { Button } from "@bpsprovkaltara/design-system";
import { FormField } from "@/components/forms/FormField";
import { TextInput, SelectInput } from "@/components/forms/inputs";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { StatusBanner } from "@/components/forms/StatusBanner";
import { useApiSubmit } from "@/components/forms/useApiSubmit";
import { FormDialog } from "@/components/ui/form-dialog";

type FormValues = z.infer<typeof updateFormasiJabatanSchema>;

export function FormasiEditForm({
  formasiId,
  satkerOptions,
  jenjangOptions,
  defaults,
  onCompleted,
}: {
  formasiId: string;
  satkerOptions: { id: string; nama: string }[];
  jenjangOptions: { id: string; nama: string }[];
  defaults: {
    satkerId: string;
    namaJabatan: string;
    jenisJabatan: JenisJabatan;
    jenjangJabatanId: string | null;
  };
  onCompleted?: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(updateFormasiJabatanSchema),
    defaultValues: {
      satkerId: defaults.satkerId,
      namaJabatan: defaults.namaJabatan,
      jenisJabatan: defaults.jenisJabatan,
      jenjangJabatanId: defaults.jenjangJabatanId,
    },
  });

  const { submit, status, error } = useApiSubmit<FormValues>({
    url: `/api/v1/formasi-jabatan/${formasiId}`,
    method: "PATCH",
    refresh: true,
    onSuccess: () => onCompleted?.(),
  });

  return (
    <form
      onSubmit={handleSubmit((data) =>
        submit({
          ...data,
          jenjangJabatanId: data.jenjangJabatanId || null,
        })
      )}
      className="space-y-4"
    >
      <StatusBanner
        status={status}
        error={error}
        successMessage="Formasi diperbarui."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormField label="Satuan Kerja" error={errors.satkerId?.message}>
          <SelectInput {...register("satkerId")}>
            {satkerOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nama}
              </option>
            ))}
          </SelectInput>
        </FormField>

        <FormField
          label="Jenis Jabatan"
          error={errors.jenisJabatan?.message}
        >
          <SelectInput {...register("jenisJabatan")}>
            {Object.entries(JENIS_JABATAN_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </SelectInput>
        </FormField>

        <FormField
          label="Nama Jabatan"
          error={errors.namaJabatan?.message}
        >
          <TextInput {...register("namaJabatan")} />
        </FormField>

        <FormField
          label="Jenjang"
          error={errors.jenjangJabatanId?.message}
        >
          <SelectInput {...register("jenjangJabatanId")}>
            <option value="">— Tidak ada —</option>
            {jenjangOptions.map((j) => (
              <option key={j.id} value={j.id}>
                {j.nama}
              </option>
            ))}
          </SelectInput>
        </FormField>
      </div>

      <SubmitButton isSubmitting={status === "loading"}>
        Simpan Perubahan
      </SubmitButton>
    </form>
  );
}

/** Modal-triggered variant, reused by the detail page and by list row actions. */
export function FormasiEditDialog({
  trigger,
  ...props
}: {
  formasiId: string;
  satkerOptions: { id: string; nama: string }[];
  jenjangOptions: { id: string; nama: string }[];
  defaults: {
    satkerId: string;
    namaJabatan: string;
    jenisJabatan: JenisJabatan;
    jenjangJabatanId: string | null;
  };
  trigger?: ReactNode;
}) {
  return (
    <FormDialog
      title="Edit Formasi"
      description="Perbarui detail formasi jabatan."
      trigger={
        trigger ?? (
          <Button size="sm" variant="outline" iconLeft={<Pencil className="h-4 w-4" />}>
            Edit
          </Button>
        )
      }
    >
      {(close) => <FormasiEditForm {...props} onCompleted={close} />}
    </FormDialog>
  );
}
