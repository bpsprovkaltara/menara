"use client";

import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { Button } from "@bpsprovkaltara/design-system";
import { ConfirmDialog } from "@bpsprovkaltara/design-system";

function deleteTrigger(loading: boolean) {
  return (
    <Button
      type="button"
      variant="link"
      size="sm"
      loading={loading}
      className="h-auto p-0 text-destructive"
    >
      Hapus
    </Button>
  );
}

export function DeletePenilaianMutasiButton({ id }: { id: string }) {
  const { submit, status, error } = useApiSubmit<Record<string, never>>({
    url: `/api/v1/penilaian-mutasi/${id}`,
    method: "DELETE",
    refresh: true,
  });
  return (
    <ConfirmDialog
      showReason={false}
      title="Hapus penilaian mutasi ini?"
      busy={status === "loading"}
      error={error}
      onConfirm={() => submit({})}
      trigger={deleteTrigger(status === "loading")}
    />
  );
}

export function DeletePenilaianTbButton({ id }: { id: string }) {
  const { submit, status, error } = useApiSubmit<Record<string, never>>({
    url: `/api/v1/penilaian-tugas-belajar/${id}`,
    method: "DELETE",
    refresh: true,
  });
  return (
    <ConfirmDialog
      showReason={false}
      title="Hapus penilaian tugas belajar ini?"
      busy={status === "loading"}
      error={error}
      onConfirm={() => submit({})}
      trigger={deleteTrigger(status === "loading")}
    />
  );
}
