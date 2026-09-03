"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { setProfilPengembanganSchema } from "@/shared/validations/profil-pengembangan.validation";
import { FormField } from "@/presentation/components/forms/FormField";
import { TextInput, SelectInput, Checkbox } from "@/presentation/components/forms/inputs";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";

type FormValues = z.infer<typeof setProfilPengembanganSchema>;

const emptyToNull = (v: unknown): string | null =>
  typeof v === "string" && v.trim() ? v : null;

export function ProfilPengembanganForm({
  pegawaiId,
  defaults,
  options,
  readOnly = false,
}: {
  pegawaiId: string;
  defaults: {
    statusPasangan: string | null;
    statusOrangTua: string | null;
    pengalamanKetuaTim: boolean;
    pengelolaAnggaran: boolean;
    agenPerubahan: string | null;
    statusIst: string | null;
    statusTbIb: string | null;
  };
  options: {
    pasangan: string[];
    orangTua: string[];
    agenPerubahan: string[];
    ist: string[];
  };
  /** Sembunyikan submit dan nonaktifkan semua input (viewer read-only). */
  readOnly?: boolean;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(setProfilPengembanganSchema),
    defaultValues: {
      pegawaiId,
      ...defaults,
    },
  });

  const { submit, status, error } = useApiSubmit<FormValues>({
    url: "/api/v1/profil-pengembangan",
    method: "POST",
    refresh: true,
  });

  return (
    <form
      onSubmit={handleSubmit((data) =>
        submit({
          ...data,
          statusPasangan: emptyToNull(data.statusPasangan),
          statusOrangTua: emptyToNull(data.statusOrangTua),
          agenPerubahan: emptyToNull(data.agenPerubahan),
          statusIst: emptyToNull(data.statusIst),
          statusTbIb: emptyToNull(data.statusTbIb),
        })
      )}
      className="space-y-4"
    >
      <StatusBanner
        status={status}
        error={error}
        successMessage="Profil pengembangan tersimpan."
      />
      <input type="hidden" {...register("pegawaiId")} />

      <fieldset disabled={readOnly} className="contents">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormField
          label="Status Pasangan"
          error={errors.statusPasangan?.message}
          hint="Opsi mengikuti tabel parameter_poin."
        >
          <SelectInput {...register("statusPasangan")}>
            <option value="">— Belum diisi —</option>
            {options.pasangan.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </SelectInput>
        </FormField>

        <FormField
          label="Status Orang Tua"
          error={errors.statusOrangTua?.message}
        >
          <SelectInput {...register("statusOrangTua")}>
            <option value="">— Belum diisi —</option>
            {options.orangTua.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </SelectInput>
        </FormField>

        <FormField
          label="Agen Perubahan (CA/CC)"
          error={errors.agenPerubahan?.message}
          hint="Jenjang peran agen perubahan (CC lebih tinggi dari CA); menambah poin penilaian tugas belajar."
        >
          <SelectInput {...register("agenPerubahan")}>
            <option value="">— Belum —</option>
            {options.agenPerubahan
              .filter((o) => o !== "Belum")
              .map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
          </SelectInput>
        </FormField>

        <FormField
          label="IST Provinsi/Kabupaten"
          error={errors.statusIst?.message}
          hint="Tes seleksi internal calon tugas belajar; lulus/nominasi menambah poin penilaian."
        >
          <SelectInput {...register("statusIst")}>
            <option value="">— Belum —</option>
            {options.ist
              .filter((o) => o !== "Belum")
              .map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
          </SelectInput>
        </FormField>

        <FormField
          label="Status Tugas/Ijin Belajar"
          error={errors.statusTbIb?.message}
          hint="Mis. TB, IB, Mengajukan, Belum."
        >
          <TextInput {...register("statusTbIb")} placeholder="Belum" />
        </FormField>
      </div>

      <div className="flex flex-wrap gap-6 pt-2">
        <Checkbox
          {...register("pengalamanKetuaTim")}
          label="Pernah menjadi Ketua Tim"
        />
        <Checkbox
          {...register("pengelolaAnggaran")}
          label="Pernah Pengelola Anggaran"
        />
      </div>
      </fieldset>

      {!readOnly && (
        <SubmitButton isSubmitting={status === "loading"}>
          Simpan Profil
        </SubmitButton>
      )}
    </form>
  );
}
