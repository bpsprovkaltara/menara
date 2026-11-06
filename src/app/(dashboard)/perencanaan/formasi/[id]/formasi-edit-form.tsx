"use client";

import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { updateFormasiJabatanSchema } from "@/shared/validations/formasi-jabatan.validation";
import { Pencil } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { FormField } from "@/presentation/components/forms/FormField";
import { SelectInput } from "@/presentation/components/forms/inputs";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { FormDialog } from "@/presentation/components/ui/form-dialog";

type FormValues = z.infer<typeof updateFormasiJabatanSchema>;

export function FormasiEditForm({
  formasiId,
  satkerOptions,
  jabatanOptions,
  defaults,
  onCompleted,
}: {
  formasiId: string;
  satkerOptions: { id: string; nama: string }[];
  /** Katalog jabatan — nama, jenis, dan jenjang ikut dari sini. */
  jabatanOptions: { id: string; nama: string; keterangan: string }[];
  defaults: { satkerId: string; jabatanId: string };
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
      jabatanId: defaults.jabatanId,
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
      onSubmit={handleSubmit((data) => submit(data))}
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

        <FormField label="Jabatan" error={errors.jabatanId?.message}>
          <SelectInput {...register("jabatanId")}>
            {jabatanOptions.map((j) => (
              <option key={j.id} value={j.id}>
                {j.nama} — {j.keterangan}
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
  /** Katalog jabatan — nama, jenis, dan jenjang ikut dari sini. */
  jabatanOptions: { id: string; nama: string; keterangan: string }[];
  defaults: { satkerId: string; jabatanId: string };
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
