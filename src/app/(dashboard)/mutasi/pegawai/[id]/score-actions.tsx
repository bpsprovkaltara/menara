"use client";

import { useApiSubmit } from "@/components/forms/useApiSubmit";
import { Button } from "@bpsprovkaltara/design-system";

export function DeletePenilaianMutasiButton({ id }: { id: string }) {
  const { submit, status } = useApiSubmit<Record<string, never>>({
    url: `/api/v1/penilaian-mutasi/${id}`,
    method: "DELETE",
    refresh: true,
  });
  return (
    <Button
      type="button"
      variant="link"
      size="sm"
      loading={status === "loading"}
      className="h-auto p-0 text-destructive"
      onClick={() => {
        if (confirm("Hapus penilaian mutasi ini?")) submit({});
      }}
    >
      Hapus
    </Button>
  );
}

export function DeletePenilaianTbButton({ id }: { id: string }) {
  const { submit, status } = useApiSubmit<Record<string, never>>({
    url: `/api/v1/penilaian-tugas-belajar/${id}`,
    method: "DELETE",
    refresh: true,
  });
  return (
    <Button
      type="button"
      variant="link"
      size="sm"
      loading={status === "loading"}
      className="h-auto p-0 text-destructive"
      onClick={() => {
        if (confirm("Hapus penilaian tugas belajar ini?")) submit({});
      }}
    >
      Hapus
    </Button>
  );
}
