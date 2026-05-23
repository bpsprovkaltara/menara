"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { createPenugasanJabatanSchema } from "@/shared/validations/penugasan-jabatan.validation";
import { STATUS_PENGISIAN_LABELS } from "@/shared/constants";
import { FormField } from "@/components/forms/FormField";
import { DateInput, SelectInput } from "@/components/forms/inputs";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { StatusBanner } from "@/components/forms/StatusBanner";
import { useApiSubmit } from "@/components/forms/useApiSubmit";

// `z.coerce.date()` punya tipe input (unknown) ≠ output (Date) di Zod 4.
type FormInput = z.input<typeof createPenugasanJabatanSchema>;
type FormOutput = z.output<typeof createPenugasanJabatanSchema>;

/** Tanggal kosong dari input <type="date"> harus dijadikan null sebelum dikirim. */
const dateOrNull = (v: unknown): string | null =>
  typeof v === "string" && v.trim() ? v : null;

export function PenugasanForm({
  formasiId,
  pegawaiOptions,
}: {
  formasiId: string;
  pegawaiOptions: { id: string; nama: string; nip: string }[];
}) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(createPenugasanJabatanSchema),
    defaultValues: {
      formasiJabatanId: formasiId,
      tglMulai: new Date().toISOString().slice(0, 10),
      tglSelesai: null,
    },
  });

  const { submit, status, error } = useApiSubmit<
    Record<string, unknown>
  >({
    url: "/api/v1/penugasan-jabatan",
    method: "POST",
    onSuccess: () => router.push(`/perencanaan/formasi/${formasiId}`),
  });

  return (
    <form
      onSubmit={handleSubmit((data) =>
        submit({
          ...data,
          tglMulai: dateOrNull(data.tglMulai),
          tglSelesai: dateOrNull(data.tglSelesai),
        })
      )}
      className="space-y-4"
    >
      <StatusBanner status={status} error={error} />

      <input type="hidden" {...register("formasiJabatanId")} />

      <FormField label="Pegawai" error={errors.pegawaiId?.message} required>
        <SelectInput {...register("pegawaiId")} defaultValue="">
          <option value="" disabled>
            Pilih pegawai…
          </option>
          {pegawaiOptions.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nama} — {p.nip}
            </option>
          ))}
        </SelectInput>
      </FormField>

      <FormField
        label="Status Pengisian"
        error={errors.statusPengisian?.message}
        required
      >
        <SelectInput {...register("statusPengisian")} defaultValue="">
          <option value="" disabled>
            Pilih status…
          </option>
          {Object.entries(STATUS_PENGISIAN_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </SelectInput>
      </FormField>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormField
          label="Tanggal Mulai"
          error={errors.tglMulai?.message}
          hint="Default hari ini; boleh dikosongkan."
        >
          <DateInput {...register("tglMulai")} />
        </FormField>
        <FormField
          label="Tanggal Selesai"
          error={errors.tglSelesai?.message}
          hint="Kosongkan bila masih aktif."
        >
          <DateInput {...register("tglSelesai")} />
        </FormField>
      </div>

      <div className="flex gap-2">
        <SubmitButton isSubmitting={status === "loading"}>
          Simpan Penugasan
        </SubmitButton>
        <button
          type="button"
          onClick={() => router.push(`/perencanaan/formasi/${formasiId}`)}
          className="text-sm px-4 py-2 rounded-lg border border-gray-300 hover:bg-gray-50"
        >
          Batal
        </button>
      </div>
    </form>
  );
}
