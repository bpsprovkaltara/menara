"use client";

import { useForm } from "react-hook-form";
import { CheckCircle2, Pencil, Trash2 } from "lucide-react";
import { JenisRencana } from "@/generated/prisma/enums";
import { FormField } from "@/components/forms/FormField";
import { NumberInput, DateInput, Textarea } from "@/components/forms/inputs";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { StatusBanner } from "@/components/forms/StatusBanner";
import { useApiSubmit } from "@/components/forms/useApiSubmit";
import { ConfirmDialog } from "@bpsprovkaltara/design-system";
import { FormDialog } from "@/components/ui/form-dialog";

type EditValues = {
  tahun: number;
  jumlah: number;
  tanggalEfektif: string;
  catatan: string;
};

function RencanaEditForm({
  id,
  jenis,
  defaults,
  onCompleted,
}: {
  id: string;
  jenis: JenisRencana;
  defaults: EditValues;
  onCompleted: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EditValues>({ defaultValues: defaults });

  const { submit, status, error } = useApiSubmit<Record<string, unknown>>({
    url: `/api/v1/rencana-penugasan/${id}`,
    method: "PATCH",
    refresh: true,
    onSuccess: onCompleted,
  });

  return (
    <form
      onSubmit={handleSubmit((v) =>
        submit({
          tahun: v.tahun,
          jumlah: jenis === JenisRencana.PEGAWAI_BARU ? v.jumlah : undefined,
          tanggalEfektif: v.tanggalEfektif || null,
          catatan: v.catatan.trim() || null,
        })
      )}
      className="space-y-4"
    >
      <StatusBanner status={status} error={error} successMessage="Rencana diperbarui." />

      <FormField label="Tahun" required error={errors.tahun?.message}>
        <NumberInput
          {...register("tahun", { required: true, valueAsNumber: true })}
          min={2000}
          max={2100}
        />
      </FormField>

      {jenis === JenisRencana.PEGAWAI_BARU && (
        <FormField label="Jumlah" required error={errors.jumlah?.message}>
          <NumberInput {...register("jumlah", { valueAsNumber: true })} min={1} />
        </FormField>
      )}

      <FormField
        label="Tanggal Efektif"
        error={errors.tanggalEfektif?.message}
        hint="Opsional — hanya untuk mengurutkan dalam satu tahun."
      >
        <DateInput {...register("tanggalEfektif")} />
      </FormField>

      <FormField label="Catatan" error={errors.catatan?.message}>
        <Textarea {...register("catatan")} rows={3} />
      </FormField>

      <SubmitButton isSubmitting={status === "loading"}>Simpan Perubahan</SubmitButton>
    </form>
  );
}

export function RencanaRowActions({
  id,
  jenis,
  ringkasan,
  defaults,
  sudahTerealisasi,
}: {
  id: string;
  jenis: JenisRencana;
  /** Ringkasan baris untuk konfirmasi hapus, mis. "Promosi — Budi ke Kasi X". */
  ringkasan: string;
  defaults: EditValues;
  /** Rencana sudah direalisasikan — tombol Realisasikan dinonaktifkan. */
  sudahTerealisasi: boolean;
}) {
  const { submit, status, error } = useApiSubmit({
    url: `/api/v1/rencana-penugasan/${id}`,
    method: "DELETE",
    refresh: true,
  });

  const realisasi = useApiSubmit({
    url: `/api/v1/rencana-penugasan/${id}/realisasi`,
    method: "POST",
    refresh: true,
  });

  return (
    <div className="flex items-center justify-end gap-1">
      <ConfirmDialog
        showReason={false}
        title="Realisasikan rencana ini?"
        description={`Rencana "${ringkasan}" akan diubah menjadi penugasan nyata dan memengaruhi data kepegawaian. Tindakan ini tidak dapat dibatalkan dari sini.`}
        busy={realisasi.status === "loading"}
        error={realisasi.error}
        onConfirm={() => realisasi.submit({})}
        trigger={
          <button
            type="button"
            aria-label="Realisasikan"
            title={sudahTerealisasi ? "Sudah direalisasikan" : "Realisasikan"}
            disabled={sudahTerealisasi}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-content-secondary transition-colors hover:bg-success/10 hover:text-success disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-content-secondary"
          >
            <CheckCircle2 className="h-4 w-4" />
          </button>
        }
      />

      <FormDialog
        title="Edit Rencana Penugasan"
        description="Jenis, pegawai, dan formasi tidak bisa diubah — hapus lalu buat baris baru bila perlu."
        trigger={
          <button
            type="button"
            aria-label="Edit"
            title="Edit"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-content-secondary transition-colors hover:bg-surface-sunken hover:text-content-primary"
          >
            <Pencil className="h-4 w-4" />
          </button>
        }
      >
        {(close) => (
          <RencanaEditForm id={id} jenis={jenis} defaults={defaults} onCompleted={close} />
        )}
      </FormDialog>

      <ConfirmDialog
        showReason={false}
        title="Hapus rencana ini?"
        description={`Rencana "${ringkasan}" akan dihapus. Tindakan ini tidak dapat dibatalkan.`}
        busy={status === "loading"}
        error={error}
        onConfirm={() => submit({})}
        trigger={
          <button
            type="button"
            aria-label="Hapus"
            title="Hapus"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-content-secondary transition-colors hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        }
      />
    </div>
  );
}
