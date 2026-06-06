"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { Skeleton } from "@bpsprovkaltara/design-system";
import { FormField } from "@/components/forms/FormField";
import { TextInput, SelectInput } from "@/components/forms/inputs";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { StatusBanner } from "@/components/forms/StatusBanner";
import { useApiSubmit } from "@/components/forms/useApiSubmit";
import { FormDrawer } from "@/components/ui/form-drawer";
import { JENIS_JABATAN_LABELS } from "@/shared/constants";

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

function FormasiForm({
  mode,
  formasiId,
  options,
  onDone,
}: {
  mode: "create" | "edit";
  formasiId?: string;
  options: FormasiFormOptions;
  onDone: () => void;
}) {
  const isEdit = mode === "edit";
  const [loading, setLoading] = useState(isEdit);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormasiFormValues>({ defaultValues: EMPTY });

  const { submit, status, error } = useApiSubmit<ReturnType<typeof buildPayload>>({
    url: isEdit ? `/api/v1/formasi-jabatan/${formasiId}` : "/api/v1/formasi-jabatan",
    method: isEdit ? "PATCH" : "POST",
    refresh: true,
    onSuccess: onDone,
  });

  useEffect(() => {
    if (!isEdit || !formasiId) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/v1/formasi-jabatan/${formasiId}`);
        const json = (await res.json()) as { data?: Record<string, unknown> };
        if (!active || !json.data) return;
        const d = json.data;
        reset({
          satkerId: String(d.satkerId ?? ""),
          namaJabatan: String(d.namaJabatan ?? ""),
          jenisJabatan: String(d.jenisJabatan ?? ""),
          jenjangJabatanId: d.jenjangJabatanId ? String(d.jenjangJabatanId) : "",
        });
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [isEdit, formasiId, reset]);

  if (loading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }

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
          {isEdit ? "Simpan Perubahan" : "Tambah Formasi"}
        </SubmitButton>
      </div>
    </form>
  );
}

export function FormasiFormDrawer({
  trigger,
  mode,
  formasiId,
  options,
}: {
  trigger: ReactNode;
  mode: "create" | "edit";
  formasiId?: string;
  options: FormasiFormOptions;
}) {
  return (
    <FormDrawer
      trigger={trigger}
      title={mode === "edit" ? "Edit Formasi Jabatan" : "Tambah Formasi Jabatan"}
      description={
        mode === "edit"
          ? "Perbarui detail formasi jabatan."
          : "Definisikan jabatan baru pada satu satuan kerja. Field bertanda * wajib."
      }
    >
      {(close) => (
        <FormasiForm
          mode={mode}
          formasiId={formasiId}
          options={options}
          onDone={close}
        />
      )}
    </FormDrawer>
  );
}
