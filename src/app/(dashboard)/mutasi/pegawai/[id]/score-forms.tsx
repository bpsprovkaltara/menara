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
import { StatusBanner, type SubmitStatus } from "@/presentation/components/forms/StatusBanner";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { FormSheet } from "@/presentation/components/ui/form-sheet";

type MutasiInput = z.infer<typeof hitungSkorMutasiSchema>;

function FormActions({
  status,
  onCancel,
}: {
  status: SubmitStatus;
  onCancel?: () => void;
}) {
  return (
    <div className="flex justify-end gap-2 border-t border-border pt-4">
      {onCancel ? (
        <Button type="button" variant="outline" onClick={onCancel}>
          Batal
        </Button>
      ) : null}
      <SubmitButton isSubmitting={status === "loading"}>Simpan</SubmitButton>
    </div>
  );
}

export function HitungMutasiForm({
  pegawaiId,
  onCompleted,
  onCancel,
}: {
  pegawaiId: string;
  onCompleted?: () => void;
  onCancel?: () => void;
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
      className="space-y-4"
    >
      <StatusBanner
        status={status}
        error={error}
        successMessage="Skor mutasi tersimpan."
      />
      <input type="hidden" {...register("pegawaiId")} />
      <FormField label="Periode" error={errors.periode?.message} required>
        <TextInput {...register("periode")} placeholder="2026-S1" />
      </FormField>
      <FormField label="Jenis Mutasi" error={errors.jenisMutasi?.message}>
        <TextInput
          {...register("jenisMutasi")}
          placeholder="Antar Satker / Antar Provinsi…"
        />
      </FormField>
      <FormActions status={status} onCancel={onCancel} />
    </form>
  );
}

type TbInput = z.infer<typeof hitungSkorTugasBelajarSchema>;

export function HitungTugasBelajarForm({
  pegawaiId,
  onCompleted,
  onCancel,
}: {
  pegawaiId: string;
  onCompleted?: () => void;
  onCancel?: () => void;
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
      className="space-y-4"
    >
      <StatusBanner
        status={status}
        error={error}
        successMessage="Skor tugas belajar tersimpan."
      />
      <input type="hidden" {...register("pegawaiId")} />
      <FormField label="Periode" error={errors.periode?.message} required>
        <TextInput {...register("periode")} placeholder="2026-S1" />
      </FormField>
      <FormField label="Jenjang Tujuan" error={errors.jenjangTujuan?.message}>
        <TextInput {...register("jenjangTujuan")} placeholder="S2, S3, IB…" />
      </FormField>
      <FormActions status={status} onCancel={onCancel} />
    </form>
  );
}

/** Drawer kanan untuk halaman detail. */
export function HitungMutasiSheet({ pegawaiId }: { pegawaiId: string }) {
  return (
    <FormSheet
      title="Hitung Skor Mutasi"
      description="Hitung dan simpan skor mutasi untuk satu periode."
      trigger={
        <Button size="sm" variant="outline" iconLeft={<Plus className="h-4 w-4" />}>
          Hitung Skor
        </Button>
      }
    >
      {(close) => (
        <HitungMutasiForm
          pegawaiId={pegawaiId}
          onCompleted={close}
          onCancel={close}
        />
      )}
    </FormSheet>
  );
}

export function HitungTugasBelajarSheet({ pegawaiId }: { pegawaiId: string }) {
  return (
    <FormSheet
      title="Hitung Skor Tugas Belajar"
      description="Hitung dan simpan skor tugas belajar untuk satu periode."
      trigger={
        <Button size="sm" variant="outline" iconLeft={<Plus className="h-4 w-4" />}>
          Hitung Skor
        </Button>
      }
    >
      {(close) => (
        <HitungTugasBelajarForm
          pegawaiId={pegawaiId}
          onCompleted={close}
          onCancel={close}
        />
      )}
    </FormSheet>
  );
}
