"use client";

import { useForm } from "react-hook-form";
import { Plus } from "lucide-react";
import { Button, Label } from "@bpsprovkaltara/design-system";
import { FormDrawer } from "@/components/ui/form-drawer";
import { useApiSubmit } from "@/components/forms/useApiSubmit";
import { StatusBanner } from "@/components/forms/StatusBanner";
import { SubmitButton } from "@/components/forms/SubmitButton";

interface FormValues {
  kode: string;
  nama: string;
  deskripsi: string;
  sortOrder: string;
}

const EMPTY: FormValues = { kode: "", nama: "", deskripsi: "", sortOrder: "" };

export function FungsiFormDrawer() {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ defaultValues: EMPTY });

  const { submit, status, error } = useApiSubmit<FormValues, unknown>({
    url: "/api/v1/fungsi-tim",
    refresh: true,
  });

  const onSubmit = async (values: FormValues) => {
    const payload: Record<string, unknown> = {
      kode: values.kode.toUpperCase(),
      nama: values.nama,
    };
    if (values.deskripsi) payload.deskripsi = values.deskripsi;
    if (values.sortOrder) payload.sortOrder = Number(values.sortOrder);
    const ok = await submit(payload as unknown as FormValues);
    if (ok) reset(EMPTY);
  };

  return (
    <FormDrawer
      trigger={
        <Button size="sm" iconLeft={<Plus className="h-4 w-4" />}>
          Tambah Fungsi
        </Button>
      }
      title="Tambah Fungsi Tim"
      description="Kategori teknis tim yang dipakai bersama lintas satker."
    >
      {(close) => (
        <form
          onSubmit={handleSubmit(async (v) => {
            await onSubmit(v);
            close();
          })}
          className="space-y-4"
        >
          <div className="space-y-2">
            <Label htmlFor="kode">Kode (uppercase A–Z dan _)</Label>
            <input
              id="kode"
              {...register("kode", {
                required: "Wajib diisi",
                pattern: { value: /^[A-Z_]{2,32}$/, message: "Hanya A-Z dan _, 2–32 char" },
              })}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm font-mono uppercase"
              placeholder="mis. SOSIAL"
            />
            {errors.kode && (
              <p className="text-xs text-destructive">{errors.kode.message}</p>
            )}
          </div>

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
          <SubmitButton isSubmitting={status === "loading"}>Simpan Fungsi</SubmitButton>
        </form>
      )}
    </FormDrawer>
  );
}
