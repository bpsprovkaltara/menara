"use client";

import { type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { FormDrawer } from "@/presentation/components/ui/form-drawer";
import { PegawaiCreateFields } from "./pegawai-form-step-fields";
import {
  buildPayload,
  EMPTY,
  type PegawaiFormOptions,
  type PegawaiFormValues,
} from "./pegawai-form-shared";

function PegawaiCreateForm({
  options,
  onDone,
}: {
  options: PegawaiFormOptions;
  onDone: () => void;
}) {
  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<PegawaiFormValues>({ defaultValues: EMPTY });

  const { submit, status, error } = useApiSubmit<
    ReturnType<typeof buildPayload>
  >({
    url: "/api/v1/pegawai",
    method: "POST",
    refresh: true,
    onSuccess: onDone,
  });

  return (
    <form
      onSubmit={handleSubmit((v) => submit(buildPayload(v, false, options)))}
      className="space-y-6"
    >
      <StatusBanner status={status} error={error} />
      <PegawaiCreateFields
        register={register}
        control={control}
        setValue={setValue}
        errors={errors}
        options={options}
      />
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <SubmitButton isSubmitting={status === "loading"}>
          Tambah Pegawai
        </SubmitButton>
      </div>
    </form>
  );
}

/**
 * Drawer-hosted Pegawai create form. Mount with a `trigger` button;
 * refreshes the list on success.
 */
export function PegawaiFormDrawer({
  trigger,
  options,
}: {
  trigger: ReactNode;
  options: PegawaiFormOptions;
}) {
  return (
    <FormDrawer
      trigger={trigger}
      title="Tambah Pegawai"
      description="Isi data pegawai baru. Field bertanda * wajib."
    >
      {(close) => <PegawaiCreateForm options={options} onDone={close} />}
    </FormDrawer>
  );
}
