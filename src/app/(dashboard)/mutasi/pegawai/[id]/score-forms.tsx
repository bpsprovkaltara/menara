"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { hitungSkorMutasiSchema } from "@/shared/validations/penilaian-mutasi.validation";
import { hitungSkorTugasBelajarSchema } from "@/shared/validations/penilaian-tugas-belajar.validation";
import { Plus } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { FormField } from "@/presentation/components/forms/FormField";
import { TextInput } from "@/presentation/components/forms/inputs";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { FormDialog } from "@/presentation/components/ui/form-dialog";

type MutasiInput = z.infer<typeof hitungSkorMutasiSchema>;

export function HitungMutasiForm({
  pegawaiId,
  onCompleted,
}: {
  pegawaiId: string;
  onCompleted?: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<MutasiInput>({
    resolver: zodResolver(hitungSkorMutasiSchema),
    defaultValues: {
      pegawaiId,
      periode: `${new Date().getFullYear()}-S1`,
      jenisMutasi: null,
      pengajuanMutasi: null,
    },
  });

  const { submit, status, error } = useApiSubmit<MutasiInput>({
    url: "/api/v1/penilaian-mutasi",
    method: "POST",
    refresh: true,
    onSuccess: () => onCompleted?.(),
  });

  return (
    <form
      onSubmit={handleSubmit((data) =>
        submit({
          ...data,
          jenisMutasi: data.jenisMutasi || null,
          pengajuanMutasi: data.pengajuanMutasi || null,
        })
      )}
      className="space-y-3"
    >
      <StatusBanner
        status={status}
        error={error}
        successMessage="Skor mutasi tersimpan."
      />
      <input type="hidden" {...register("pegawaiId")} />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
        <FormField label="Periode" error={errors.periode?.message} required>
          <TextInput {...register("periode")} placeholder="2026-S1" />
        </FormField>
        <FormField
          label="Jenis Mutasi"
          error={errors.jenisMutasi?.message}
        >
          <TextInput
            {...register("jenisMutasi")}
            placeholder="Antar Satker / Antar Provinsi…"
          />
        </FormField>
        <SubmitButton isSubmitting={status === "loading"}>
          Hitung Skor Mutasi
        </SubmitButton>
      </div>
    </form>
  );
}

type TbInput = z.infer<typeof hitungSkorTugasBelajarSchema>;

export function HitungTugasBelajarForm({
  pegawaiId,
  onCompleted,
}: {
  pegawaiId: string;
  onCompleted?: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TbInput>({
    resolver: zodResolver(hitungSkorTugasBelajarSchema),
    defaultValues: {
      pegawaiId,
      periode: `${new Date().getFullYear()}-S1`,
      jenjangTujuan: null,
    },
  });

  const { submit, status, error } = useApiSubmit<TbInput>({
    url: "/api/v1/penilaian-tugas-belajar",
    method: "POST",
    refresh: true,
    onSuccess: () => onCompleted?.(),
  });

  return (
    <form
      onSubmit={handleSubmit((data) =>
        submit({ ...data, jenjangTujuan: data.jenjangTujuan || null })
      )}
      className="space-y-3"
    >
      <StatusBanner
        status={status}
        error={error}
        successMessage="Skor tugas belajar tersimpan."
      />
      <input type="hidden" {...register("pegawaiId")} />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
        <FormField label="Periode" error={errors.periode?.message} required>
          <TextInput {...register("periode")} placeholder="2026-S1" />
        </FormField>
        <FormField
          label="Jenjang Tujuan"
          error={errors.jenjangTujuan?.message}
        >
          <TextInput
            {...register("jenjangTujuan")}
            placeholder="S2, S3, IB…"
          />
        </FormField>
        <SubmitButton isSubmitting={status === "loading"}>
          Hitung Skor Tugas Belajar
        </SubmitButton>
      </div>
    </form>
  );
}

/** Modal-triggered variants for the detail page. */
export function HitungMutasiDialog({ pegawaiId }: { pegawaiId: string }) {
  return (
    <FormDialog
      title="Hitung Skor Mutasi"
      description="Hitung dan simpan skor mutasi untuk satu periode."
      trigger={
        <Button size="sm" variant="outline" iconLeft={<Plus className="h-4 w-4" />}>
          Hitung Skor
        </Button>
      }
    >
      {(close) => <HitungMutasiForm pegawaiId={pegawaiId} onCompleted={close} />}
    </FormDialog>
  );
}

export function HitungTugasBelajarDialog({
  pegawaiId,
}: {
  pegawaiId: string;
}) {
  return (
    <FormDialog
      title="Hitung Skor Tugas Belajar"
      description="Hitung dan simpan skor tugas belajar untuk satu periode."
      trigger={
        <Button size="sm" variant="outline" iconLeft={<Plus className="h-4 w-4" />}>
          Hitung Skor
        </Button>
      }
    >
      {(close) => (
        <HitungTugasBelajarForm pegawaiId={pegawaiId} onCompleted={close} />
      )}
    </FormDialog>
  );
}
