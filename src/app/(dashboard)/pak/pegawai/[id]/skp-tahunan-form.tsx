"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { setSkpTahunanSchema } from "@/shared/validations/skp-tahunan.validation";
import { FormField } from "@/components/forms/FormField";
import { NumberInput, SelectInput } from "@/components/forms/inputs";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { StatusBanner } from "@/components/forms/StatusBanner";
import { useApiSubmit } from "@/components/forms/useApiSubmit";

type FormInput = z.input<typeof setSkpTahunanSchema>;
type FormOutput = z.output<typeof setSkpTahunanSchema>;

export function SkpTahunanForm({
  pegawaiId,
  predikatOptions,
}: {
  pegawaiId: string;
  predikatOptions: { id: string; nama: string }[];
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(setSkpTahunanSchema),
    defaultValues: {
      pegawaiId,
      tahun: new Date().getFullYear(),
      predikatSkpId: "",
    },
  });

  const { submit, status, error } = useApiSubmit<FormOutput>({
    url: "/api/v1/skp-tahunan",
    method: "POST",
    refresh: true,
    onSuccess: () =>
      reset({
        pegawaiId,
        tahun: new Date().getFullYear(),
        predikatSkpId: "",
      }),
  });

  return (
    <form
      onSubmit={handleSubmit((data) => submit(data))}
      className="space-y-3"
    >
      <StatusBanner
        status={status}
        error={error}
        successMessage="Predikat SKP tersimpan."
      />
      <input type="hidden" {...register("pegawaiId")} />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
        <FormField label="Tahun" error={errors.tahun?.message} required>
          <NumberInput
            {...register("tahun", { valueAsNumber: true })}
            min={2000}
            max={2100}
          />
        </FormField>
        <FormField
          label="Predikat"
          error={errors.predikatSkpId?.message}
          required
        >
          <SelectInput {...register("predikatSkpId")}>
            <option value="" disabled>
              Pilih predikat…
            </option>
            {predikatOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nama}
              </option>
            ))}
          </SelectInput>
        </FormField>
        <SubmitButton isSubmitting={status === "loading"}>
          Simpan Predikat
        </SubmitButton>
      </div>
    </form>
  );
}
