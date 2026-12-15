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
import { Button } from "@/presentation/components/ui/button";
import { FormSheet } from "@/presentation/components/ui/form-sheet";
import { Pencil } from "lucide-react";

type FormValues = z.infer<typeof setProfilPengembanganSchema>;

const emptyToNull = (v: unknown): string | null =>
  typeof v === "string" && v.trim() ? v : null;

export function ProfilPengembanganForm({
  pegawaiId,
  defaults,
  options,
  onCompleted,
  onCancel,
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
  onCompleted?: () => void;
  onCancel?: () => void;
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
    onSuccess: () => onCompleted?.(),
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
      className="space-y-5"
    >
      <StatusBanner
        status={status}
        error={error}
        successMessage="Profil pengembangan tersimpan."
      />
      <input type="hidden" {...register("pegawaiId")} />

      <div className="space-y-4">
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

      <div className="flex flex-col gap-3">
        <Checkbox
          {...register("pengalamanKetuaTim")}
          label="Pernah menjadi Ketua Tim"
        />
        <Checkbox
          {...register("pengelolaAnggaran")}
          label="Pernah Pengelola Anggaran"
        />
      </div>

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

/** Drawer kanan untuk halaman detail; hanya dirender untuk peran yang boleh menulis. */
export function ProfilPengembanganSheet(
  props: Omit<Parameters<typeof ProfilPengembanganForm>[0], "onCompleted" | "onCancel">
) {
  return (
    <FormSheet
      title="Ubah Profil Pengembangan"
      description="Masukan untuk skoring Mutasi dan Tugas Belajar. Penyimpanan ulang menimpa nilai sebelumnya."
      trigger={
        <Button size="sm" variant="outline" iconLeft={<Pencil className="h-4 w-4" />}>
          Ubah Profil
        </Button>
      }
    >
      {(close) => (
        <ProfilPengembanganForm {...props} onCompleted={close} onCancel={close} />
      )}
    </FormSheet>
  );
}
