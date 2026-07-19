"use client";

import { useApiSubmit } from "@/components/forms/useApiSubmit";
import { Button } from "@bpsprovkaltara/design-system";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";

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

export function DeletePenetapanButton({
  penetapanId,
}: {
  penetapanId: string;
}) {
  const { submit, status, error } = useApiSubmit<Record<string, never>>({
    url: `/api/v1/penetapan-pak/${penetapanId}`,
    method: "DELETE",
    refresh: true,
  });
  return (
    <ConfirmDeleteDialog
      title="Hapus penetapan PAK ini?"
      loading={status === "loading"}
      error={error}
      onConfirm={() => submit({})}
      trigger={deleteTrigger(status === "loading")}
    />
  );
}

export function DeleteAkBulananButton({ akBulananId }: { akBulananId: string }) {
  const { submit, status, error } = useApiSubmit<Record<string, never>>({
    url: `/api/v1/ak-bulanan/${akBulananId}`,
    method: "DELETE",
    refresh: true,
  });
  return (
    <ConfirmDeleteDialog
      title="Hapus capaian AK bulan ini?"
      loading={status === "loading"}
      error={error}
      onConfirm={() => submit({})}
      trigger={deleteTrigger(status === "loading")}
    />
  );
}
