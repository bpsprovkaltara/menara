"use client";

import { useForm } from "react-hook-form";
import { FormField } from "@/components/forms/FormField";
import { TextInput, SelectInput } from "@/components/forms/inputs";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { StatusBanner } from "@/components/forms/StatusBanner";
import { useApiSubmit } from "@/components/forms/useApiSubmit";
import { FormDrawer } from "@/components/ui/form-drawer";
import { JENIS_JABATAN_LABELS } from "@/shared/constants";
import type { ReactNode } from "react";

export type FormasiFormOptions = {
  satker: { id: string; nama: string }[];
  jenjang: { id: string; nama: string }[];
};

type FormasiFormValues = {
  satkerId: string;
  namaJabatan: string;
  jenisJabatan: string;
  jenjangJabatanId: string;
};

const EMPTY: FormasiFormValues = {
  satkerId: "",
  namaJabatan: "",
  jenisJabatan: "",
  jenjangJabatanId: "",
};

function buildPayload(v: FormasiFormValues) {
  return {
    satkerId: v.satkerId,
    namaJabatan: v.namaJabatan,
    jenisJabatan: v.jenisJabatan,
    jenjangJabatanId: v.jenjangJabatanId || null,
  };
}

/** Create-only form — editing routes through FormasiEditDialog instead. */
function FormasiForm({
  options,
  defaultSatkerId,
  onDone,
}: {
  options: FormasiFormOptions;
  defaultSatkerId?: string;
  onDone: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormasiFormValues>({
    defaultValues: { ...EMPTY, satkerId: defaultSatkerId ?? "" },
  });

  const { submit, status, error } = useApiSubmit<ReturnType<typeof buildPayload>>({
    url: "/api/v1/formasi-jabatan",
    method: "POST",
    refresh: true,
    onSuccess: onDone,
  });

  return (
    <form
      onSubmit={handleSubmit((v) => submit(buildPayload(v)))}
      className="space-y-6"
    >
      <StatusBanner status={status} error={error} />

      <section className="space-y-4">
        <FormField label="Satuan Kerja" required error={errors.satkerId?.message}>
          <SelectInput
            {...register("satkerId", { required: "Wajib dipilih" })}
            defaultValue=""
          >
            <option value="" disabled>
              Pilih satuan kerja…
            </option>
            {options.satker.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nama}
              </option>
            ))}
          </SelectInput>
        </FormField>

        <FormField
          label="Nama Jabatan"
          required
          error={errors.namaJabatan?.message}
          hint="Mis. Statistisi Ahli Pertama, Pranata Komputer Ahli Muda."
        >
          <TextInput {...register("namaJabatan", { required: "Wajib diisi" })} />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Jenis Jabatan" required error={errors.jenisJabatan?.message}>
            <SelectInput
              {...register("jenisJabatan", { required: "Wajib dipilih" })}
              defaultValue=""
            >
              <option value="" disabled>
                Pilih jenis…
              </option>
              {Object.entries(JENIS_JABATAN_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField
            label="Jenjang"
            hint="Opsional — untuk jabatan fungsional."
          >
            <SelectInput {...register("jenjangJabatanId")} defaultValue="">
              <option value="">— Tidak ada —</option>
              {options.jenjang.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.nama}
                </option>
              ))}
            </SelectInput>
          </FormField>
        </div>
      </section>

      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <SubmitButton isSubmitting={status === "loading"}>
          Tambah Formasi
        </SubmitButton>
      </div>
    </form>
  );
}

export function FormasiFormDrawer({
  trigger,
  options,
  defaultSatkerId,
}: {
  trigger: ReactNode;
  options: FormasiFormOptions;
  /** Pre-select satker sesuai konteks halaman (mis. satker aktif peta jabatan). */
  defaultSatkerId?: string;
}) {
  return (
    <FormDrawer
      trigger={trigger}
      title="Tambah Formasi Jabatan"
      description="Definisikan jabatan baru pada satu satuan kerja. Field bertanda * wajib."
    >
      {(close) => (
        <FormasiForm
          options={options}
          defaultSatkerId={defaultSatkerId}
          onDone={close}
        />
      )}
    </FormDrawer>
  );
}
