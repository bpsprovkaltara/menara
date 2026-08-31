"use client";

import { useForm } from "react-hook-form";
import { Plus } from "lucide-react";
import { Button } from "@bpsprovkaltara/design-system";
import { FormDrawer } from "@/components/ui/form-drawer";
import { FormField } from "@/components/forms/FormField";
import { SelectInput, TextInput, Textarea } from "@/components/forms/inputs";
import { useApiSubmit } from "@/components/forms/useApiSubmit";
import { StatusBanner } from "@/components/forms/StatusBanner";
import { SubmitButton } from "@/components/forms/SubmitButton";
import {
  buildPayload,
  EMPTY,
  type TimKerjaFormOptions,
  type TimKerjaFormValues,
} from "./tim-form-shared";

interface TimFormDrawerProps {
  options: TimKerjaFormOptions;
  trigger?: React.ReactNode;
}

export function TimFormDrawer({ options, trigger }: TimFormDrawerProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TimKerjaFormValues>({ defaultValues: EMPTY });

  const { submit, status, error } = useApiSubmit<TimKerjaFormValues, unknown>({
    url: "/api/v1/tim-kerja",
    refresh: true,
  });

  const onSubmit = async (values: TimKerjaFormValues): Promise<boolean> => {
    const ok = await submit(buildPayload(values, false) as unknown as TimKerjaFormValues);
    if (ok) reset(EMPTY);
    return ok;
  };

  return (
    <FormDrawer
      trigger={
        trigger ?? (
          <Button size="sm" iconLeft={<Plus className="h-4 w-4" />}>
            Tambah Tim
          </Button>
        )
      }
      title="Tambah Tim Kerja"
      description="Buat tim baru di satu unit kerja dengan fungsi tertentu."
    >
      {(close) => (
        <form
          onSubmit={handleSubmit(async (v) => {
            const ok = await onSubmit(v);
            if (ok) close();
          })}
          className="space-y-6"
        >
          <StatusBanner status={status} error={error} />

          <FormField
            label="Unit Kerja"
            required
            error={errors.unitKerjaId?.message}
          >
            <SelectInput
              {...register("unitKerjaId", { required: "Wajib dipilih" })}
              defaultValue=""
            >
              <option value="" disabled>
                Pilih satker…
              </option>
              {options.unitKerja.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nama}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField
            label="Fungsi Tim"
            required
            error={errors.fungsiTimId?.message}
          >
            <SelectInput
              {...register("fungsiTimId", { required: "Wajib dipilih" })}
              defaultValue=""
            >
              <option value="" disabled>
                Pilih fungsi…
              </option>
              {options.fungsi.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.kode} — {f.nama}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField
            label="Nama Tim"
            hint="Opsional — diturunkan dari fungsi + unit bila kosong."
            error={errors.nama?.message}
          >
            <TextInput
              {...register("nama")}
              placeholder="mis. Tim Sosial Bulungan"
            />
          </FormField>

          <FormField label="Deskripsi" error={errors.deskripsi?.message}>
            <Textarea {...register("deskripsi")} rows={3} />
          </FormField>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <SubmitButton isSubmitting={status === "loading"}>
              Simpan Tim
            </SubmitButton>
          </div>
        </form>
      )}
    </FormDrawer>
  );
}
