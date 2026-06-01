"use client";

import { useRouter } from "next/navigation";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Plus, Trash2 } from "lucide-react";
import { setKebutuhanPegawaiSchema } from "@/shared/validations/kebutuhan-pegawai.validation";
import { FormField } from "@/components/forms/FormField";
import { NumberInput, SelectInput } from "@/components/forms/inputs";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { StatusBanner } from "@/components/forms/StatusBanner";
import { useApiSubmit } from "@/components/forms/useApiSubmit";
import { Button } from "@bpsprovkaltara/design-system";

// `z.coerce` fields punya tipe input (unknown) ≠ output (number) di Zod 4.
// RHF v7 menerima ini lewat generic ketiga `TTransformedValues`.
type FormInput = z.input<typeof setKebutuhanPegawaiSchema>;
type FormOutput = z.output<typeof setKebutuhanPegawaiSchema>;

export function KebutuhanForm({
  formasiId,
  jenjangOptions,
  defaults,
}: {
  formasiId: string;
  jenjangOptions: { id: string; nama: string }[];
  defaults: {
    tahun: number;
    kebutuhan: number;
    existing: number;
    detail: { jenjangJabatanId: string; jumlah: number }[];
  };
}) {
  const router = useRouter();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(setKebutuhanPegawaiSchema),
    defaultValues: {
      formasiJabatanId: formasiId,
      tahun: defaults.tahun,
      kebutuhan: defaults.kebutuhan,
      existing: defaults.existing,
      detail: defaults.detail,
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "detail",
  });

  const { submit, status, error } = useApiSubmit<FormOutput>({
    url: "/api/v1/kebutuhan-pegawai",
    method: "POST",
    onSuccess: () => router.push(`/perencanaan/formasi/${formasiId}`),
  });

  return (
    <form
      onSubmit={handleSubmit((data) => submit(data))}
      className="space-y-5"
    >
      <StatusBanner status={status} error={error} />

      <input type="hidden" {...register("formasiJabatanId")} />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <FormField label="Tahun" error={errors.tahun?.message} required>
          <NumberInput
            {...register("tahun", { valueAsNumber: true })}
            min={2000}
            max={2100}
          />
        </FormField>
        <FormField
          label="Kebutuhan"
          error={errors.kebutuhan?.message}
          required
        >
          <NumberInput
            {...register("kebutuhan", { valueAsNumber: true })}
            min={0}
          />
        </FormField>
        <FormField
          label="Existing"
          error={errors.existing?.message}
          required
          hint="Jumlah pegawai yang saat ini menempati formasi."
        >
          <NumberInput
            {...register("existing", { valueAsNumber: true })}
            min={0}
          />
        </FormField>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <label className="block text-sm font-medium text-foreground">
            Rincian per Jenjang
          </label>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            iconLeft={<Plus className="h-4 w-4" />}
            onClick={() => append({ jenjangJabatanId: "", jumlah: 0 })}
          >
            Tambah baris
          </Button>
        </div>
        {fields.length === 0 ? (
          <p className="rounded border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
            Belum ada rincian. Opsional — boleh dikosongkan.
          </p>
        ) : (
          <div className="space-y-2">
            {fields.map((field, index) => (
              <div key={field.id} className="flex items-start gap-2">
                <div className="flex-1">
                  <SelectInput
                    {...register(`detail.${index}.jenjangJabatanId` as const)}
                    defaultValue={field.jenjangJabatanId}
                  >
                    <option value="" disabled>
                      Pilih jenjang…
                    </option>
                    {jenjangOptions.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.nama}
                      </option>
                    ))}
                  </SelectInput>
                  {errors.detail?.[index]?.jenjangJabatanId && (
                    <p className="mt-1 text-xs text-destructive">
                      {errors.detail[index]?.jenjangJabatanId?.message}
                    </p>
                  )}
                </div>
                <div className="w-32">
                  <NumberInput
                    {...register(`detail.${index}.jumlah` as const, {
                      valueAsNumber: true,
                    })}
                    min={0}
                    placeholder="Jumlah"
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => remove(index)}
                  className="text-muted-foreground hover:text-destructive"
                  aria-label="Hapus baris"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <SubmitButton isSubmitting={status === "loading"}>
          Simpan Kebutuhan
        </SubmitButton>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push(`/perencanaan/formasi/${formasiId}`)}
        >
          Batal
        </Button>
      </div>
    </form>
  );
}
