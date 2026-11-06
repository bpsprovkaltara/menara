"use client";

import { useForm, useWatch } from "react-hook-form";
import { Plus, Pencil } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { FormSheet } from "@/presentation/components/ui/form-sheet";
import { FormField } from "@/presentation/components/forms/FormField";
import {
  Checkbox,
  DateInput,
  SelectInput,
  TextInput,
  Textarea,
} from "@/presentation/components/forms/inputs";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import type { JenisSatker } from "@/generated/prisma/client";
import {
  buildPayload,
  EMPTY,
  JENIS_SATKER_OPTIONS,
  type TimFormRow,
  type TimKerjaFormOptions,
  type TimKerjaFormValues,
} from "./tim-form-shared";

interface TimFormSheetProps {
  options: TimKerjaFormOptions;
  row?: TimFormRow;
  trigger?: React.ReactNode;
}

export function TimFormSheet({ options, row, trigger }: TimFormSheetProps) {
  const isEdit = row !== undefined;
  const defaults: TimKerjaFormValues = isEdit
    ? {
        nama: row.nama,
        fungsiTimId: row.fungsiTimId ?? "",
        deskripsi: row.deskripsi ?? "",
        berlakuPadaJenisSatker: row.berlakuPadaJenisSatker,
        jabatanPenugasanIds: row.jabatanPenugasanIds,
        tglMulai: row.tglMulai,
        tglSelesai: row.tglSelesai,
      }
    : EMPTY;

  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    clearErrors,
    reset,
    formState: { errors },
  } = useForm<TimKerjaFormValues>({ defaultValues: defaults });

  const { submit, status, error } = useApiSubmit<
    Record<string, unknown>,
    unknown
  >({
    url: isEdit ? `/api/v1/tim-kerja/${row.id}` : "/api/v1/tim-kerja",
    method: isEdit ? "PATCH" : "POST",
    refresh: true,
  });

  const cakupan = useWatch({ control, name: "berlakuPadaJenisSatker" });
  const slotIds = useWatch({ control, name: "jabatanPenugasanIds" });

  const toggleJenis = (jenis: JenisSatker, checked: boolean) => {
    const next = checked
      ? [...new Set([...cakupan, jenis])]
      : cakupan.filter((item) => item !== jenis);
    setValue("berlakuPadaJenisSatker", next);
    if (next.length > 0) clearErrors("berlakuPadaJenisSatker");
  };

  const toggleSlot = (id: string, checked: boolean) => {
    const next = checked
      ? [...new Set([...slotIds, id])]
      : slotIds.filter((item) => item !== id);
    setValue("jabatanPenugasanIds", next);
    if (next.length > 0) clearErrors("jabatanPenugasanIds");
  };

  const onSubmit = async (values: TimKerjaFormValues): Promise<boolean> => {
    let valid = true;
    if (values.berlakuPadaJenisSatker.length < 1) {
      setError("berlakuPadaJenisSatker", {
        message: "Pilih paling tidak satu jenis satker",
      });
      valid = false;
    }
    if (values.jabatanPenugasanIds.length < 1) {
      setError("jabatanPenugasanIds", {
        message: "Pilih paling tidak satu jabatan penugasan",
      });
      valid = false;
    }
    if (!valid) return false;

    const ok = await submit(
      buildPayload(values, isEdit) as Record<string, unknown>,
    );
    if (ok && !isEdit) reset(EMPTY);
    return ok;
  };

  return (
    <FormSheet
      trigger={
        trigger ??
        (isEdit ? (
          <Button size="sm" variant="ghost" iconLeft={<Pencil className="h-3 w-3" />}>
            Edit
          </Button>
        ) : (
          <Button size="sm" iconLeft={<Plus className="h-4 w-4" />}>
            Tambah Tim
          </Button>
        ))
      }
      title={isEdit ? `Edit ${row.nama}` : "Tambah Tim Kerja"}
      description={
        isEdit
          ? "Ubah nama, cakupan, slot, dan masa aktif. Fungsi tidak dapat diubah."
          : "Definisikan tim sekali untuk seluruh organisasi. Pilih cakupan jenis satker dan slot jabatan penugasan."
      }
    >
      {(close) => (
        <form
          noValidate
          onSubmit={handleSubmit(async (v) => {
            const ok = await onSubmit(v);
            if (ok) close();
          })}
          className="space-y-6"
        >
          <StatusBanner status={status} error={error} />

          <FormField label="Nama Tim" required error={errors.nama?.message}>
            <TextInput
              {...register("nama", { required: "Wajib diisi" })}
              placeholder="mis. Tim Sosial"
            />
          </FormField>

          {!isEdit ? (
            <FormField
              label="Fungsi Tim"
              hint="Opsional."
              error={errors.fungsiTimId?.message}
            >
              <SelectInput {...register("fungsiTimId")} defaultValue="">
                <option value="">— Tidak ada —</option>
                {options.fungsi.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.kode} — {f.nama}
                  </option>
                ))}
              </SelectInput>
            </FormField>
          ) : null}

          <div className="space-y-1.5">
            <fieldset className="flex flex-col items-start gap-2">
              <legend className="text-sm font-medium text-foreground">
                Cakupan jenis satker
                <span className="ml-0.5 text-destructive">*</span>
              </legend>
              {JENIS_SATKER_OPTIONS.map((opt) => (
                <Checkbox
                  key={opt.value}
                  checked={cakupan.includes(opt.value)}
                  onChange={(e) => toggleJenis(opt.value, e.target.checked)}
                  label={opt.label}
                />
              ))}
            </fieldset>
            {errors.berlakuPadaJenisSatker?.message ? (
              <p className="text-xs text-destructive">
                {errors.berlakuPadaJenisSatker.message}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Tim berlaku di satker jenis ini.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <fieldset className="flex flex-col items-start gap-2">
              <legend className="text-sm font-medium text-foreground">
                Jabatan penugasan
                <span className="ml-0.5 text-destructive">*</span>
              </legend>
              {options.jabatanPenugasan.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Belum ada jabatan penugasan. Tambah di katalog terlebih dahulu.
                </p>
              ) : (
                options.jabatanPenugasan.map((j) => (
                  <Checkbox
                    key={j.id}
                    checked={slotIds.includes(j.id)}
                    onChange={(e) => toggleSlot(j.id, e.target.checked)}
                    label={`${j.kode} — ${j.nama}`}
                  />
                ))
              )}
            </fieldset>
            {errors.jabatanPenugasanIds?.message ? (
              <p className="text-xs text-destructive">
                {errors.jabatanPenugasanIds.message}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Slot yang diisi per satker. Boleh lebih dari satu ketua.
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Tanggal mulai" error={errors.tglMulai?.message}>
              <DateInput {...register("tglMulai")} />
            </FormField>
            <FormField label="Tanggal selesai" error={errors.tglSelesai?.message}>
              <DateInput {...register("tglSelesai")} />
            </FormField>
          </div>

          <FormField label="Deskripsi" error={errors.deskripsi?.message}>
            <Textarea {...register("deskripsi")} rows={3} />
          </FormField>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <SubmitButton isSubmitting={status === "loading"}>
              {isEdit ? "Simpan Perubahan" : "Simpan Tim"}
            </SubmitButton>
          </div>
        </form>
      )}
    </FormSheet>
  );
}
