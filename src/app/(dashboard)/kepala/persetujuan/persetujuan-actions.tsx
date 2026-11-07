"use client";

import { useState } from "react";
import { Button } from "@/presentation/components/ui/button";
import { FormField } from "@/presentation/components/forms/FormField";
import { TextInput } from "@/presentation/components/forms/inputs";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { FormDialog } from "@/presentation/components/ui/form-dialog";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";

function PersetujuanForm({
  id,
  targetStatus,
  actionLabel,
  onClose,
}: {
  id: string;
  targetStatus: "SIAP_USUL" | "DITOLAK";
  actionLabel: string;
  onClose: () => void;
}) {
  const [catatan, setCatatan] = useState("");
  const { submit, status, error } = useApiSubmit<{
    statusUsulan: string;
    catatanVerifikator: string | null;
  }>({
    url: `/api/v1/usulan-kenaikan-pangkat/${id}`,
    method: "PATCH",
    refresh: true,
    onSuccess: onClose,
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit({ statusUsulan: targetStatus, catatanVerifikator: catatan || null });
      }}
      className="space-y-3 pt-2"
    >
      <StatusBanner status={status} error={error} successMessage="Status usulan diperbarui." />
      <FormField label="Catatan" required={targetStatus === "DITOLAK"}>
        <TextInput
          value={catatan}
          onChange={(e) => setCatatan(e.target.value)}
          placeholder={
            targetStatus === "DITOLAK"
              ? "Alasan penolakan"
              : "Opsional"
          }
          required={targetStatus === "DITOLAK"}
          maxLength={1000}
        />
      </FormField>
      <SubmitButton isSubmitting={status === "loading"}>{actionLabel}</SubmitButton>
    </form>
  );
}

export function SetujuiButton({ id }: { id: string }) {
  return (
    <FormDialog
      trigger={<Button size="sm">Setujui</Button>}
      title="Setujui Usulan"
      description="Usulan akan berpindah ke status Siap Usul."
    >
      {(close) => (
        <PersetujuanForm
          id={id}
          targetStatus="SIAP_USUL"
          actionLabel="Setujui"
          onClose={close}
        />
      )}
    </FormDialog>
  );
}

export function TolakButton({ id }: { id: string }) {
  return (
    <FormDialog
      trigger={
        <Button size="sm" variant="outline" className="text-destructive">
          Tolak
        </Button>
      }
      title="Tolak Usulan"
      description="Usulan akan berpindah ke status Ditolak."
    >
      {(close) => (
        <PersetujuanForm
          id={id}
          targetStatus="DITOLAK"
          actionLabel="Tolak"
          onClose={close}
        />
      )}
    </FormDialog>
  );
}
