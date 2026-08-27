"use client";

import { useForm } from "react-hook-form";
import { Plus, Pencil } from "lucide-react";
import { Button, Label } from "@bpsprovkaltara/design-system";
import { FormDrawer } from "@/components/ui/form-drawer";
import { useApiSubmit } from "@/components/forms/useApiSubmit";
import { StatusBanner } from "@/components/forms/StatusBanner";
import { SubmitButton } from "@/components/forms/SubmitButton";

export interface FungsiRow {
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

/** Drawer create ATAU edit fungsi tim. Edit: `kode` immutable, tak dapat diubah. */
export function FungsiFormDrawer({ row }: { row?: FungsiRow }) {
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
    url: isEdit ? `/api/v1/fungsi-tim/${row.id}` : "/api/v1/fungsi-tim",
    method: isEdit ? "PATCH" : "POST",
    refresh: true,
  });

  const onSubmit = async (values: FormValues): Promise<boolean> => {
    const payload: Record<string, unknown> =
      isEdit ? { nama: values.nama } : { kode: values.kode.toUpperCase(), nama: values.nama };
    if (values.deskripsi) payload.deskripsi = values.deskripsi;
    if (values.sortOrder) payload.sortOrder = Number(values.sortOrder);
    const ok = await submit(payload);
    if (ok) reset(EMPTY);
    return ok;
  };

  return (
    <FormDrawer
      trigger={
        isEdit ? (
          <Button size="sm" variant="ghost" iconLeft={<Pencil className="h-3 w-3" />}>
            Edit
          </Button>
        ) : (
          <Button size="sm" iconLeft={<Plus className="h-4 w-4" />}>
            Tambah Fungsi
          </Button>
        )
      }
      title={isEdit ? `Edit Fungsi ${row.kode}` : "Tambah Fungsi Tim"}
      description="Kategori teknis tim yang dipakai bersama lintas satker. Kode tidak dapat diubah setelah dibuat."
    >
      {(close) => (
        <form
          onSubmit={handleSubmit(async (v) => {
            const ok = await onSubmit(v);
            if (ok) close();
          })}
          className="space-y-4"
        >
          {!isEdit && (
            <div className="space-y-2">
              <Label htmlFor="kode">Kode (uppercase A–Z dan _)</Label>
              <input
                id="kode"
                {...register("kode", {
                  required: "Wajib diisi",
                  pattern: {
                    value: /^[A-Z_]{2,32}$/,
                    message: "Hanya A-Z dan _, 2–32 char",
                  },
                })}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm font-mono uppercase"
                placeholder="mis. SOSIAL"
              />
              {errors.kode && (
                <p className="text-xs text-destructive">{errors.kode.message}</p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="nama">Nama</Label>
            <input
              id="nama"
              {...register("nama", { required: "Wajib diisi" })}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder="mis. Tim Sosial"
            />
            {errors.nama && (
              <p className="text-xs text-destructive">{errors.nama.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="deskripsi">Deskripsi (opsional)</Label>
            <textarea
              id="deskripsi"
              {...register("deskripsi")}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              rows={2}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="sortOrder">Urutan (opsional)</Label>
            <input
              id="sortOrder"
              type="number"
              {...register("sortOrder")}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder="mis. 10"
            />
          </div>

          <StatusBanner status={status} error={error} />
          <SubmitButton isSubmitting={status === "loading"}>
            {isEdit ? "Simpan Perubahan" : "Simpan Fungsi"}
          </SubmitButton>
        </form>
      )}
    </FormDrawer>
  );
}
