"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { FormField } from "@/presentation/components/forms/FormField";
import { TextInput, DateInput, Checkbox } from "@/presentation/components/forms/inputs";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import type { SubmitStatus } from "@/presentation/components/forms/StatusBanner";
import { FormSheet } from "@/presentation/components/ui/form-sheet";
import {
  ConfirmDialog,
} from "@/presentation/components/ui/confirm-action-dialog";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { NAMA_BULAN } from "@/shared/utils/pak";

interface PeriodeFormProps {
  id?: string;
  defaultValues?: {
    tahun: number;
    nama: string;
    tanggalEfektif: string; // YYYY-MM-DD
    aktif: boolean;
    catatan?: string | null;
  };
  trigger: React.ReactNode;
}

function PeriodeForm({
  id,
  defaultValues,
  onClose,
}: {
  id?: string;
  defaultValues?: PeriodeFormProps["defaultValues"];
  onClose: () => void;
}) {
  const router = useRouter();
  const [tahun, setTahun] = useState(String(defaultValues?.tahun ?? new Date().getFullYear()));
  const [nama, setNama] = useState(defaultValues?.nama ?? "");
  const [tanggalEfektif, setTanggalEfektif] = useState(defaultValues?.tanggalEfektif ?? "");
  const [aktif, setAktif] = useState(defaultValues?.aktif ?? true);
  const [catatan, setCatatan] = useState(defaultValues?.catatan ?? "");
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");
    setError(null);
    const url = id
      ? `/api/v1/periode-kenaikan-pangkat/${id}`
      : "/api/v1/periode-kenaikan-pangkat";
    const method = id ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tahun: Number(tahun),
        nama,
        tanggalEfektif,
        aktif,
        catatan: catatan || null,
      }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      error?: string;
      details?: Array<{ message?: string }>;
    };
    if (!res.ok || json.success === false) {
      setStatus("error");
      setError(json.error ?? json.details?.[0]?.message ?? `Gagal (${res.status})`);
      return;
    }
    setStatus("success");
    router.refresh();
    onClose();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <StatusBanner status={status} error={error} successMessage="Periode tersimpan." />
      <section className="space-y-4">
        <FormField label="Tahun" required>
          <TextInput
            type="number"
            min={2000}
            max={2100}
            value={tahun}
            onChange={(e) => setTahun(e.target.value)}
            required
          />
        </FormField>
        <FormField label="Tanggal Efektif" required>
          <DateInput
            value={tanggalEfektif}
            onChange={(e) => setTanggalEfektif(e.target.value)}
            required
          />
        </FormField>
        <FormField label="Nama Periode" required>
          <TextInput
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            placeholder="mis. Periode April 2026"
            required
            maxLength={120}
          />
        </FormField>
        <FormField label="Catatan">
          <TextInput
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            placeholder="Opsional"
            maxLength={500}
          />
        </FormField>
        <FormField label="">
          <Checkbox
            checked={aktif}
            onChange={(e) => setAktif(e.target.checked)}
            label="Aktif"
          />
        </FormField>
      </section>
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onClose}>
          Batal
        </Button>
        <SubmitButton isSubmitting={status === "loading"}>
          {id ? "Simpan" : "Tambah"}
        </SubmitButton>
      </div>
    </form>
  );
}

export function TambahPeriodeSheet() {
  return (
    <FormSheet
      description="Sistem memetakan bulan memenuhi AK ke periode usulan terdekat berikutnya."
      trigger={
        <Button size="sm" iconLeft={<Plus className="h-4 w-4" />}>
          Tambah Periode
        </Button>
      }
      title="Tambah Periode Kenaikan Pangkat"
    >
      {(close) => <PeriodeForm onClose={close} />}
    </FormSheet>
  );
}

export function EditPeriodeSheet({
  id,
  tahun,
  nama,
  tanggalEfektif,
  aktif,
  catatan,
}: {
  id: string;
  tahun: number;
  nama: string;
  tanggalEfektif: string;
  aktif: boolean;
  catatan?: string | null;
}) {
  return (
    <FormSheet
      trigger={
        <Button
          variant="link"
          size="sm"
          className="h-auto p-0"
          iconLeft={<Pencil className="h-3 w-3" />}
        >
          Edit
        </Button>
      }
      title="Edit Periode Kenaikan Pangkat"
    >
      {(close) => (
        <PeriodeForm
          id={id}
          defaultValues={{ tahun, nama, tanggalEfektif, aktif, catatan }}
          onClose={close}
        />
      )}
    </FormSheet>
  );
}

export function DeletePeriodeButton({ id }: { id: string }) {
  const { submit, status, error } = useApiSubmit<Record<string, never>>({
    url: `/api/v1/periode-kenaikan-pangkat/${id}`,
    method: "DELETE",
    refresh: true,
  });
  return (
    <ConfirmDialog
      showReason={false}
      title="Hapus periode kenaikan pangkat ini?"
      busy={status === "loading"}
      error={error}
      onConfirm={() => submit({})}
      trigger={
        <Button
          type="button"
          variant="link"
          size="sm"
          loading={status === "loading"}
          className="h-auto p-0 text-destructive"
        >
          Hapus
        </Button>
      }
    />
  );
}

export { NAMA_BULAN };
