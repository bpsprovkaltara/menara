"use client";

import { useForm } from "react-hook-form";
import { Plus } from "lucide-react";
import { Button, Label } from "@bpsprovkaltara/design-system";
import { FormDrawer } from "@/components/ui/form-drawer";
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
          className="space-y-4"
        >
          <div className="space-y-2">
            <Label htmlFor="unitKerjaId">Unit Kerja</Label>
            <select
              id="unitKerjaId"
              {...register("unitKerjaId", { required: "Wajib dipilih" })}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
            >
              <option value="">— pilih satker —</option>
              {options.unitKerja.map((u) => (
                <option key={u.id} value={u.id}>{u.nama}</option>
              ))}
            </select>
            {errors.unitKerjaId && (
              <p className="text-xs text-destructive">{errors.unitKerjaId.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="fungsiTimId">Fungsi Tim</Label>
            <select
              id="fungsiTimId"
              {...register("fungsiTimId", { required: "Wajib dipilih" })}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
            >
              <option value="">— pilih fungsi —</option>
              {options.fungsi.map((f) => (
                <option key={f.id} value={f.id}>{f.kode} — {f.nama}</option>
              ))}
            </select>
            {errors.fungsiTimId && (
              <p className="text-xs text-destructive">{errors.fungsiTimId.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="nama">Nama Tim (opsional — diturunkan bila kosong)</Label>
            <input
              id="nama"
              {...register("nama")}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder="mis. Tim Sosial Bulungan"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="deskripsi">Deskripsi (opsional)</Label>
            <textarea
              id="deskripsi"
              {...register("deskripsi")}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              rows={3}
            />
          </div>

          <StatusBanner status={status} error={error} />
          <SubmitButton isSubmitting={status === "loading"}>Simpan Tim</SubmitButton>
        </form>
      )}
    </FormDrawer>
  );
}
