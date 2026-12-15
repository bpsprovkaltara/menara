"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Plus } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { createPenetapanPakSchema } from "@/shared/validations/penetapan-pak.validation";
import { FormField } from "@/presentation/components/forms/FormField";
import {
  NumberInput,
  DateInput,
  SelectInput,
  Textarea,
} from "@/presentation/components/forms/inputs";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { FormSheet } from "@/presentation/components/ui/form-sheet";

type FormInput = z.input<typeof createPenetapanPakSchema>;
type FormOutput = z.output<typeof createPenetapanPakSchema>;

export function PenetapanPakForm({
  pegawaiId,
  golonganOptions,
  onCompleted,
  onCancel,
}: {
  pegawaiId: string;
  golonganOptions: { id: string; kode: string }[];
  onCompleted?: () => void;
  onCancel?: () => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(createPenetapanPakSchema),
    defaultValues: {
      pegawaiId,
      golonganId: null,
      tanggalPak: new Date().toISOString().slice(0, 10),
      nilaiPakLama: 0,
      nilaiAkIntegrasi: 0,
      bahanDinilai: null,
    },
  });

  const { submit, status, error } = useApiSubmit<Record<string, unknown>>({
    url: "/api/v1/penetapan-pak",
    method: "POST",
    refresh: true,
    onSuccess: () => {
      reset({
        pegawaiId,
        golonganId: null,
        tanggalPak: new Date().toISOString().slice(0, 10),
        nilaiPakLama: 0,
        nilaiAkIntegrasi: 0,
        bahanDinilai: null,
      });
      onCompleted?.();
    },
  });

  return (
    <form
      onSubmit={handleSubmit((data) =>
        submit({
          ...data,
          golonganId: data.golonganId || null,
        })
      )}
      className="space-y-6"
    >
      <StatusBanner
        status={status}
        error={error}
        successMessage="Penetapan PAK ditambahkan."
      />
      <input type="hidden" {...register("pegawaiId")} />

      <section className="space-y-4">
        <FormField
          label="Tanggal PAK"
          error={errors.tanggalPak?.message}
          required
        >
          <DateInput {...register("tanggalPak")} />
        </FormField>
        <FormField label="Golongan" error={errors.golonganId?.message}>
          <SelectInput {...register("golonganId")}>
            <option value="">— Sama dgn pegawai —</option>
            {golonganOptions.map((g) => (
              <option key={g.id} value={g.id}>
                {g.kode}
              </option>
            ))}
          </SelectInput>
        </FormField>
        <FormField
          label="Nilai PAK Lama"
          error={errors.nilaiPakLama?.message}
          required
        >
          <NumberInput
            {...register("nilaiPakLama", { valueAsNumber: true })}
            min={0}
            step={0.01}
          />
        </FormField>
        <FormField
          label="Nilai AK Integrasi"
          error={errors.nilaiAkIntegrasi?.message}
        >
          <NumberInput
            {...register("nilaiAkIntegrasi", { valueAsNumber: true })}
            min={0}
            step={0.01}
          />
        </FormField>
        <FormField label="Bahan Dinilai" error={errors.bahanDinilai?.message}>
          <Textarea {...register("bahanDinilai")} rows={3} />
        </FormField>
      </section>

      <div className="flex justify-end gap-2 border-t border-border pt-4">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            Batal
          </Button>
        ) : null}
        <SubmitButton isSubmitting={status === "loading"}>Simpan</SubmitButton>
      </div>
    </form>
  );
}

/** Drawer kanan untuk halaman detail. */
export function PenetapanPakSheet(props: {
  pegawaiId: string;
  golonganOptions: { id: string; kode: string }[];
}) {
  return (
    <FormSheet
      title="Tambah Penetapan PAK"
      description="Catat penetapan angka kredit baru untuk pegawai ini."
      trigger={
        <Button size="sm" variant="outline" iconLeft={<Plus className="h-4 w-4" />}>
          Tambah
        </Button>
      }
    >
      {(close) => <PenetapanPakForm {...props} onCompleted={close} onCancel={close} />}
    </FormSheet>
  );
}
