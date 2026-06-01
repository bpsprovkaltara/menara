"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { createFormasiJabatanSchema } from "@/shared/validations/formasi-jabatan.validation";
import { JENIS_JABATAN_LABELS } from "@/shared/constants";
import { Plus } from "lucide-react";
import { FormField } from "@/components/forms/FormField";
import { TextInput, SelectInput } from "@/components/forms/inputs";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { Button } from "@bpsprovkaltara/design-system";
import { StatusBanner } from "@/components/forms/StatusBanner";
import { useApiSubmit } from "@/components/forms/useApiSubmit";
import { FormDialog } from "@/components/ui/form-dialog";

type FormValues = z.infer<typeof createFormasiJabatanSchema>;

interface CreatedFormasi {
  id: string;
}

export function FormasiCreateForm({
  satkerOptions,
  jenjangOptions,
  onCompleted,
  onCancel,
}: {
  satkerOptions: { id: string; nama: string }[];
  jenjangOptions: { id: string; nama: string }[];
  /** When provided, called on success instead of navigating to the detail page. */
  onCompleted?: () => void;
  /** Overrides the default "Batal" behaviour (navigate back to list). */
  onCancel?: () => void;
}) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(createFormasiJabatanSchema),
    defaultValues: { jenjangJabatanId: null },
  });

  const { submit, status, error } = useApiSubmit<FormValues, CreatedFormasi>({
    url: "/api/v1/formasi-jabatan",
    method: "POST",
    refresh: Boolean(onCompleted),
    onSuccess: (data) => {
      if (onCompleted) onCompleted();
      else router.push(`/perencanaan/formasi/${data.id}`);
    },
  });

  return (
    <form
      onSubmit={handleSubmit((data) =>
        submit({
          ...data,
          // dropdown kosong → null, agar lolos validasi Zod uuid().nullable()
          jenjangJabatanId: data.jenjangJabatanId || null,
        })
      )}
      className="space-y-4 max-w-2xl"
    >
      <StatusBanner status={status} error={error} />

      <FormField
        label="Satuan Kerja"
        error={errors.satkerId?.message}
        required
      >
        <SelectInput {...register("satkerId")} defaultValue="">
          <option value="" disabled>
            Pilih satuan kerja…
          </option>
          {satkerOptions.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nama}
            </option>
          ))}
        </SelectInput>
      </FormField>

      <FormField
        label="Nama Jabatan"
        error={errors.namaJabatan?.message}
        required
        hint="Mis. Statistisi Ahli Pertama, Pranata Komputer Ahli Muda."
      >
        <TextInput {...register("namaJabatan")} />
      </FormField>

      <FormField
        label="Jenis Jabatan"
        error={errors.jenisJabatan?.message}
        required
      >
        <SelectInput {...register("jenisJabatan")} defaultValue="">
          <option value="" disabled>
            Pilih jenis…
          </option>
          {Object.entries(JENIS_JABATAN_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </SelectInput>
      </FormField>

      <FormField
        label="Jenjang"
        error={errors.jenjangJabatanId?.message}
        hint="Opsional — diperlukan untuk jabatan fungsional."
      >
        <SelectInput
          {...register("jenjangJabatanId")}
          defaultValue=""
        >
          <option value="">— Tidak ada —</option>
          {jenjangOptions.map((j) => (
            <option key={j.id} value={j.id}>
              {j.nama}
            </option>
          ))}
        </SelectInput>
      </FormField>

      <div className="flex gap-2 pt-2">
        <SubmitButton isSubmitting={status === "loading"}>
          Simpan Formasi
        </SubmitButton>
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            onCancel ? onCancel() : router.push("/perencanaan/formasi")
          }
        >
          Batal
        </Button>
      </div>
    </form>
  );
}

/** Modal-triggered create variant for the formasi list page. */
export function FormasiCreateButton(props: {
  satkerOptions: { id: string; nama: string }[];
  jenjangOptions: { id: string; nama: string }[];
}) {
  return (
    <FormDialog
      title="Tambah Formasi Jabatan"
      description="Definisikan jabatan baru pada satu satuan kerja."
      trigger={
        <Button iconLeft={<Plus className="h-4 w-4" />}>Tambah Formasi</Button>
      }
    >
      {(close) => (
        <FormasiCreateForm
          {...props}
          onCompleted={close}
          onCancel={close}
        />
      )}
    </FormDialog>
  );
}
