"use client";

import { useForm } from "react-hook-form";
import { Plus, Pencil } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { FormSheet } from "@/presentation/components/ui/form-sheet";
import { FormField } from "@/presentation/components/forms/FormField";
import { TextInput, Textarea, NumberInput } from "@/presentation/components/forms/inputs";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";

export interface JabatanPenugasanRow {
  id: string;
  kode: string;
  nama: string;
  deskripsi: string | null;
  sortOrder: number;
}

interface FormValues {
  kode: string;
  nama: string;
  deskripsi: string;
  sortOrder: string;
}

const EMPTY: FormValues = { kode: "", nama: "", deskripsi: "", sortOrder: "" };

/** Drawer create ATAU edit jabatan penugasan. Edit: `kode` immutable, tak dapat diubah. */
export function JabatanPenugasanFormSheet({ row }: { row?: JabatanPenugasanRow }) {
  const isEdit = row !== undefined;
  const defaults: FormValues = isEdit
    ? {
        kode: row.kode,
        nama: row.nama,
        deskripsi: row.deskripsi ?? "",
        sortOrder: String(row.sortOrder),
      }
    : EMPTY;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ defaultValues: defaults });

  const { submit, status, error } = useApiSubmit<
    Record<string, unknown>,
    unknown
  >({
    url: isEdit ? `/api/v1/jabatan-penugasan/${row.id}` : "/api/v1/jabatan-penugasan",
    method: isEdit ? "PATCH" : "POST",
    refresh: true,
  });

  const onSubmit = async (values: FormValues): Promise<boolean> => {
    const payload: Record<string, unknown> = isEdit
      ? { nama: values.nama }
      : { kode: values.kode.toUpperCase(), nama: values.nama };
    if (values.deskripsi) payload.deskripsi = values.deskripsi;
    if (values.sortOrder) payload.sortOrder = Number(values.sortOrder);
    const ok = await submit(payload);
    if (ok) reset(EMPTY);
    return ok;
  };

  return (
    <FormSheet
      trigger={
        isEdit ? (
          <Button size="sm" variant="ghost" iconLeft={<Pencil className="h-3 w-3" />}>
            Edit
          </Button>
        ) : (
          <Button size="sm" iconLeft={<Plus className="h-4 w-4" />}>
            Tambah Jabatan
          </Button>
        )
      }
      title={isEdit ? `Edit Jabatan ${row.kode}` : "Tambah Jabatan Penugasan"}
      description="Peran dalam tim (ketua, anggota, PPK, dll.) yang dipakai sebagai slot lintas satker. Kode tidak dapat diubah setelah dibuat."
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

          {!isEdit && (
            <FormField
              label="Kode"
              required
              hint="Huruf besar A–Z dan _, 2–32 karakter."
              error={errors.kode?.message}
            >
              <TextInput
                {...register("kode", {
                  required: "Wajib diisi",
                  pattern: {
                    value: /^[A-Z_]{2,32}$/,
                    message: "Hanya A-Z dan _, 2–32 char",
                  },
                })}
                className="font-mono uppercase"
                placeholder="mis. KETUA"
              />
            </FormField>
          )}

          <FormField label="Nama" required error={errors.nama?.message}>
            <TextInput
              {...register("nama", { required: "Wajib diisi" })}
              placeholder="mis. Ketua Tim"
            />
          </FormField>

          <FormField label="Deskripsi" error={errors.deskripsi?.message}>
            <Textarea {...register("deskripsi")} rows={2} />
          </FormField>

          <FormField
            label="Urutan"
            hint="Opsional — angka lebih kecil tampil lebih dulu."
            error={errors.sortOrder?.message}
          >
            <NumberInput {...register("sortOrder")} placeholder="mis. 10" />
          </FormField>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <SubmitButton isSubmitting={status === "loading"}>
              {isEdit ? "Simpan Perubahan" : "Simpan Jabatan"}
            </SubmitButton>
          </div>
        </form>
      )}
    </FormSheet>
  );
}
