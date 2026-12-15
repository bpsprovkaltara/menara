"use client";

import { useForm } from "react-hook-form";
import { FormField } from "@/presentation/components/forms/FormField";
import { SelectInput } from "@/presentation/components/forms/inputs";
import { Button } from "@/presentation/components/ui/button";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { FormSheet } from "@/presentation/components/ui/form-sheet";
import type { ReactNode } from "react";

export type FormasiFormOptions = {
  satker: { id: string; nama: string }[];
  /**
   * Katalog jabatan. Nama jabatan tidak lagi diketik bebas di sini — dulu
   * itulah sebabnya "Statistisi Ahli Pertama" hidup sebagai string terpisah
   * di tiap satker dan tidak bisa dicocokkan dengan jabatan pegawai.
   */
  jabatan: { id: string; nama: string; keterangan: string }[];
};

type FormasiFormValues = {
  satkerId: string;
  jabatanId: string;
};

const EMPTY: FormasiFormValues = { satkerId: "", jabatanId: "" };

function buildPayload(v: FormasiFormValues) {
  return { satkerId: v.satkerId, jabatanId: v.jabatanId };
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
          label="Jabatan"
          required
          error={errors.jabatanId?.message}
          hint="Dipilih dari katalog jabatan. Belum ada di daftar? Tambahkan lebih dulu di Katalog Jabatan."
        >
          <SelectInput
            {...register("jabatanId", { required: "Wajib dipilih" })}
            defaultValue=""
          >
            <option value="" disabled>
              Pilih jabatan…
            </option>
            {options.jabatan.map((j) => (
              <option key={j.id} value={j.id}>
                {j.nama} — {j.keterangan}
              </option>
            ))}
          </SelectInput>
        </FormField>
      </section>

      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onDone}>
          Batal
        </Button>
        <SubmitButton isSubmitting={status === "loading"}>
          Tambah Formasi
        </SubmitButton>
      </div>
    </form>
  );
}

export function FormasiFormSheet({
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
    <FormSheet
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
    </FormSheet>
  );
}
